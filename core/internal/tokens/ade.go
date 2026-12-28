package tokens

import (
	"path/filepath"
	"strings"
	"unicode"
)

// An ADE is an app that runs agents for the person, such as Conductor, T3 Code or the Claude desktop app. A log tells it
// in two ways: Claude Code writes `entrypoint` on every record and Codex `originator` on its first, which some apps set to
// their own name; and an app that keeps worktrees keeps them in a folder of its own. Nothing else is read as a sign of
// one: a hook command that names an app stands in the sessions of every other app too.

// detailVersion is bumped when more is read of who ran a reply and how long it took, so logs that are still there are
// read again. Unlike FoldVersion it changes no count, so a new read only adds to the entry.
const detailVersion = 1

const (
	adeCommandLine = "command-line"
	adeSDK         = "sdk"
	// loggedPrefix is before a name Winch does not know, so that no log can pass for one it does.
	loggedPrefix = "log:"
	// maxClient bounds a client name: a longer one is no name and is not kept (S-R3).
	maxClient = 64
)

var adeNames = map[string]string{
	adeCommandLine: "Command line",
	adeSDK:         "Script or SDK",
	"claude":       "Claude desktop",
	"codex":        "Codex desktop",
	"conductor":    "Conductor",
	"orca":         "Orca",
	"paseo":        "Paseo",
	"spacevibe":    "SpaceVibe",
	"superset":     "Superset",
	"synara":       "Synara",
	"t3":           "T3 Code",
	"vscode":       "VS Code extension",
}

// adeClients is what the logs call the clients Winch knows, in lower case.
var adeClients = map[string]string{
	"cli": adeCommandLine, "codex_cli_rs": adeCommandLine, "codex-tui": adeCommandLine, "codex_tui": adeCommandLine,
	"sdk-cli": adeSDK, "sdk-ts": adeSDK, "sdk-py": adeSDK, "codex_exec": adeSDK,
	"claude-desktop": "claude", "codex desktop": "codex",
	"claude-vscode": "vscode", "codex_vscode": "vscode",
	"t3-code": "t3", "t3 code": "t3", "t3code_desktop": "t3",
	"spacevibe_desktop": "spacevibe",
	"synara_desktop":    "synara", "synara": "synara",
	"conductor": "conductor", "orca": "orca", "paseo": "paseo", "superset": "superset",
}

// adeFolders are the folders under the home folder where an app keeps the worktrees it makes.
var adeFolders = []struct{ folder, ade string }{
	{"conductor/workspaces", "conductor"},
	{"orca/workspaces", "orca"},
	{".paseo/worktrees", "paseo"},
	{".superset/worktrees", "superset"},
	{".synara/worktrees", "synara"},
	{".t3/worktrees", "t3"},
	{".t3/scratch", "t3"},
}

// clientName is a client as a log names it, or "" when that is no name.
func clientName(logged string) string {
	name := strings.TrimSpace(logged)
	if len(name) > maxClient || strings.ContainsFunc(name, func(r rune) bool { return !unicode.IsPrint(r) }) {
		return ""
	}
	return name
}

// adeOfFolder is the ADE whose worktrees hold cwd, or "".
func adeOfFolder(home, cwd string) string {
	for _, f := range adeFolders {
		if strings.HasPrefix(cwd, filepath.Join(home, f.folder)+"/") {
			return f.ade
		}
	}
	return ""
}

// adeOf is who ran a reply: the app its log names, else the app whose worktree it ran in, else how the agent was
// started. key is "" and name nil when nothing is known.
func adeOf(client, folder string) (key string, name *string) {
	key, known := adeClients[strings.ToLower(client)]
	switch {
	case !known && client != "":
		return loggedPrefix + client, &client
	case (!known || key == adeCommandLine || key == adeSDK) && folder != "":
		key = folder
	case !known:
		return "", nil
	}
	label := adeNames[key]
	return key, &label
}
