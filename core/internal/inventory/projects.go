package inventory

import (
	"cmp"
	"context"
	"path/filepath"
	"regexp"
	"slices"
	"strings"

	"winch.spacevibe.dev/core/internal/fsx"
	"winch.spacevibe.dev/core/internal/ojson"
	"winch.spacevibe.dev/core/internal/roots"
	"winch.spacevibe.dev/core/internal/textjs"
	"winch.spacevibe.dev/core/internal/toml"
)

// Project discovery. SpaceVibe looks where the agents already recorded a path:
//   - the cwd in the head of the newest session logs of each folder under claude/projects (the folder name is a
//     lossy encoding of the path and cannot be decoded),
//   - the [projects."<path>"] tables of Codex config.toml, and
//   - the keys of projects in Claude Code's own state file (~/.claude.json), which outlive the logs: Claude Code deletes
//     those after 30 days. Only the keys are used here.
//
// A session can start inside a project, so each path also stands for the folder that holds the repository it is in, and
// for every folder between the two, as Claude Code looks for project skills; a path inside .claude/worktrees/ (a copy)
// stands only for the project that holds the copy. A folder counts only if it still exists (or cannot be checked: then
// a recorded path is listed and reported as not readable) and has a .claude folder of its own. The home folder is
// skipped (its .claude is the global one). Bounded: at most 3 log files per folder, 64 KB each, at most MaxProjects
// folders, those with the newest logs first. Trade-off: a project never opened with either CLI is not found.
const (
	projectHeadBytes     = 64 * 1024
	projectLogsPerFolder = 3
	maxPathBytes         = 4096 // no system opens a longer path, and every folder of it is looked up
)

// lineBreak is ICU's line terminators, which its "." does not match: \n, \v, \f, \r, U+0085, U+2028, U+2029.
const lineBreak = `\n\x0B\x0C\r\x{85}\x{2028}\x{2029}`

var cwdPattern = regexp.MustCompile(`"cwd":"((?:[^"\\]|\\[^` + lineBreak + `])*)"`)

// DiscoverProjects lists the absolute paths of the projects that have their own .claude folder.
func DiscoverProjects(r roots.Roots) []string { return discoverProjects(context.Background(), r) }

// discoverProjects is DiscoverProjects that stops early when the context ends; the caller checks the
// context afterwards, so a partial list is never used.
func discoverProjects(ctx context.Context, r roots.Roots) []string {
	globalClaude := fsx.RealPath(r.Claude.Root)
	seen := []string{}
	known := map[string]struct{}{}
	// add lists path when it has a .claude folder of its own. recorded: an agent wrote this very path down.
	add := func(path string, recorded bool) {
		dir := textjs.JoinPath(path, ".claude")
		// A .claude that cannot be looked up (a denied parent) is kept: Read reports the project as not readable.
		there := isDirectory(dir) || recorded && fsx.PathPresence(dir) == fsx.Unknown
		if !there || fsx.RealPath(dir) == globalClaude {
			return
		}
		resolved := textjs.Normalize(path)
		if _, dup := known[resolved]; !dup && len(seen) < MaxProjects {
			known[resolved] = struct{}{}
			seen = append(seen, resolved)
		}
	}
	candidates := append(logCwds(ctx, r.Claude.Logs), codexProjectKeys(filepath.Join(r.Codex.Root, "config.toml"))...)
	candidates = append(candidates, claudeProjectKeys(r.ClaudeState)...)
	looked := map[string]struct{}{}
	for _, path := range candidates {
		if ctx.Err() != nil || len(seen) >= MaxProjects {
			return seen
		}
		if !strings.HasPrefix(path, "/") || len(path) > maxPathBytes {
			continue
		}
		path, _, _ = strings.Cut(path, worktreesPart)
		if _, done := looked[path]; done || path == "" {
			continue
		}
		looked[path] = struct{}{}
		add(path, true)
		for _, parent := range foldersUpToRepository(path) {
			add(parent, false)
		}
	}
	return seen
}

// worktreesPart is in the path of a copy Claude Code made of a project.
const worktreesPart = "/.claude/worktrees/"

// foldersUpToRepository lists the parents of path up to the first folder with a .git, nearest first; none when path is
// that folder itself, or in no repository.
func foldersUpToRepository(path string) []string {
	var parents []string
	for dir := textjs.Normalize(path); ; dir = filepath.Dir(dir) {
		if fsx.PathPresence(textjs.JoinPath(dir, ".git")) == fsx.Present {
			return parents
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			return nil
		}
		parents = append(parents, parent)
	}
}

// claudeProjectKeys are the folders Claude Code keeps settings of its own for. A file that cannot be used gives none; the
// MCP servers page, which shows what else is in it, says so.
func claudeProjectKeys(stateFile string) []string {
	state, _, _ := ReadConfig(stateFile)
	value, ok := state.Member("projects")
	if !ok {
		return nil
	}
	members, _ := value.ObjectValue()
	out := make([]string, len(members))
	for i, m := range members {
		out[i] = m.Key
	}
	return out
}

func logCwds(ctx context.Context, logsDir string) []string {
	type found struct {
		path, folder string
		mtime        float64
	}
	var all []found
	for _, folder := range listDir(logsDir) {
		if ctx.Err() != nil {
			return nil
		}
		base := textjs.JoinPath(logsDir, folder)
		type logFile struct {
			name  string
			mtime float64
		}
		var logs []logFile
		for _, name := range listDir(base) {
			if !strings.HasSuffix(name, ".jsonl") {
				continue
			}
			if m, ok := fsx.ModifiedMs(textjs.JoinPath(base, name)); ok {
				logs = append(logs, logFile{name, m})
			}
		}
		slices.SortFunc(logs, func(a, b logFile) int {
			if a.mtime != b.mtime {
				return cmp.Compare(b.mtime, a.mtime)
			}
			return strings.Compare(a.name, b.name)
		})
		if len(logs) > projectLogsPerFolder {
			logs = logs[:projectLogsPerFolder]
		}
		for _, log := range logs {
			cwd, matched, valid := cwdInHead(textjs.JoinPath(base, log.name))
			if !matched {
				continue
			}
			if valid {
				all = append(all, found{cwd, folder, log.mtime})
			}
			break
		}
	}
	slices.SortFunc(all, func(a, b found) int {
		if a.mtime != b.mtime {
			return cmp.Compare(b.mtime, a.mtime)
		}
		return strings.Compare(a.folder, b.folder)
	})
	if len(all) > MaxProjects {
		all = all[:MaxProjects]
	}
	out := make([]string, len(all))
	for i, f := range all {
		out[i] = f.path
	}
	return out
}

// cwdInHead looks for a "cwd" in the head of a log. matched is false when there is none; valid is false when
// the match is not a valid JSON string.
func cwdInHead(path string) (cwd string, matched, valid bool) {
	data, _ := readData(path, projectHeadBytes)
	m := cwdPattern.FindStringSubmatch(textjs.Repair(string(data)))
	if m == nil {
		return "", false, false
	}
	doc, err := ojson.ParseString(`"` + m[1] + `"`)
	if err != nil {
		return "", true, false
	}
	s, ok := doc.Root().StringValue()
	return s, true, ok
}

func codexProjectKeys(configFile string) []string {
	data, ok := readData(configFile, maxTextBytes)
	if !ok {
		return nil
	}
	doc := toml.Read(textjs.Repair(string(data)))
	var out []string
	for _, p := range doc.TablePaths([]string{"projects"}) {
		if len(p) >= 2 {
			out = append(out, p[1])
		}
	}
	return out
}
