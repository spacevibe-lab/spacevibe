package inventory

import (
	"path/filepath"
	"slices"
	"strings"

	"winch.spacevibe.dev/core/internal/fsx"
	"winch.spacevibe.dev/core/internal/hashes"
	"winch.spacevibe.dev/core/internal/usage"
)

// skillCopies are the folders of the skills one CLI has several of under one name, by CLI, name and row key. The logs name
// a skill without its project, so the use of such a skill goes to the row whose folder the log names. A row can have two
// folders of one CLI (~/.codex/skills/x and ~/.agents/skills/x).
type skillCopies struct {
	folders map[CLI]map[string]map[string][]string
	real    map[string]string
}

func skillCopiesOf(inv Snapshot) skillCopies {
	c := skillCopies{map[CLI]map[string]map[string][]string{}, map[string]string{}}
	for _, item := range slices.Concat(inv.shared, inv.Items) {
		if item.Kind != KindSkill {
			continue
		}
		if c.folders[item.CLI] == nil {
			c.folders[item.CLI] = map[string]map[string][]string{}
		}
		for _, name := range slices.Compact([]string{hashes.Bare(item.Name), hashes.Bare(item.Entry)}) {
			if c.folders[item.CLI][name] == nil {
				c.folders[item.CLI][name] = map[string][]string{}
			}
			c.folders[item.CLI][name][item.Key()] = append(c.folders[item.CLI][name][item.Key()], filepath.Dir(item.File))
		}
	}
	return c
}

// realFolder is folder with its links followed. A folder in Claude Code's copy of a project is that of the project.
func (c skillCopies) realFolder(folder string) string {
	if project, inside, ok := strings.Cut(folder, worktreesPart); ok {
		if _, rest, ok := strings.Cut(inside, "/"); ok {
			folder = project + "/" + rest
		}
	}
	real, ok := c.real[folder]
	if !ok {
		real = fsx.RealPath(folder)
		c.real[folder] = real
	}
	return real
}

// use is the use of the skill of one row under name: all use of the name when no other row has it.
func (c skillCopies) use(totals usage.CLITotals, cli CLI, name, key string) usage.NameUsage {
	rows := c.folders[cli][name]
	if len(rows) < 2 {
		return totals.Skill[name]
	}
	own, known := map[string]bool{}, map[string]bool{}
	for row, folders := range rows {
		for _, folder := range folders {
			real := c.realFolder(folder)
			known[real] = true
			if row == key {
				own[real] = true
			}
		}
	}
	return totals.SkillAt(name,
		func(dir string) bool { return own[c.realFolder(dir)] },
		func(dir string) bool { return known[c.realFolder(dir)] })
}
