package inventory

import (
	"os"
	"path/filepath"
	"testing"
	"time"

	"winch.spacevibe.dev/core/internal/usage"
)

// Skills of one name in several projects each have their own use, and a row with two folders has the use of both.
func TestUseGoesToTheCopyThatRan(t *testing.T) {
	h := newTempHome(t)
	for _, project := range []string{"work/a", "work/b", "work/c"} {
		h.write(project+"/.claude/skills/deploy/SKILL.md", skillFile("deploy"))
	}
	h.write(".claude/.claude.json", `{"projects":{"`+h.path("work/a")+`":{},"`+h.path("work/b")+`":{},"`+h.path("work/c")+`":{}}}`)
	h.write("shared/linked/SKILL.md", skillFile("linked"))
	for _, project := range []string{"work/a", "work/b"} {
		if err := os.Symlink(h.path("shared/linked"), h.path(project+"/.claude/skills/linked")); err != nil {
			t.Fatal(err)
		}
	}
	h.write(".codex/skills/twice/SKILL.md", skillFile("twice"))
	h.write(".agents/skills/twice/SKILL.md", skillFile("twice"))

	session := func(dirs ...string) usage.SkillUse {
		return usage.SkillUse{Days: []string{"2026-10-20"}, Dirs: dirs}
	}
	all := usage.NameUsage{Sessions: 9, Days: []string{"2026-10-20"}, Last: ptr("2026-10-20")}
	totals := &usage.Totals{
		Claude: usage.CLITotals{
			Skill: map[string]usage.NameUsage{"deploy": all, "linked": all},
			SkillUse: map[string][]usage.SkillUse{
				"deploy": {session(h.path("work/a/.claude/skills/deploy")), session(h.path("work/a/.claude/worktrees/fix/.claude/skills/deploy")), session(h.path("work/b/.claude/skills/deploy"))},
				"linked": {session(h.path("work/a/.claude/skills/linked"))},
			},
		},
		Codex: usage.CLITotals{
			Skill:    map[string]usage.NameUsage{"twice": all},
			SkillUse: map[string][]usage.SkillUse{"twice": {session(h.path(".agents/skills/twice")), session(h.path(".codex/skills/twice"))}},
		},
	}
	inv := AttachUsage(Read(h.roots()), &usage.Input{State: "ready", Totals: totals}, time.Now())
	got := map[string]int{}
	for _, item := range inv.Items {
		if item.Kind == KindSkill {
			got[filepath.Dir(item.File)] = item.Cells.For(item.CLI).Runs
		}
	}
	for folder, want := range map[string]int{
		"work/a/.claude/skills/deploy": 2, "work/b/.claude/skills/deploy": 1, "work/c/.claude/skills/deploy": 0,
		// One skill behind two links: the use of one is the use of both.
		"work/a/.claude/skills/linked": 1, "work/b/.claude/skills/linked": 1,
	} {
		if n, ok := got[h.path(folder)]; !ok || n != want {
			t.Errorf("%s = %d (%v), want %d", folder, n, ok, want)
		}
	}
	if n, ok := got[h.path(".codex/skills/twice")]; !ok || n != 9 {
		t.Errorf("twice = %d (%v), want 9", n, ok)
	}
}
