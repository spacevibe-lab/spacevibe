package mutate

import (
	"context"
	"os"
	"strings"
	"testing"

	"winch.spacevibe.dev/core/internal/coreerr"
	"winch.spacevibe.dev/core/internal/inventory"
	"winch.spacevibe.dev/core/internal/roots"
)

// BL-SKILLS-14: loadout.copyMany copies the picked rows into one CLI as one entry, one Undo.

func copyManyHome(t *testing.T) (tempHome, roots.Roots) {
	h := newHome(t)
	h.write(".codex/skills/one/SKILL.md", skillMd("one", "first"))
	h.write(".codex/skills/two/SKILL.md", skillMd("two", "second"))
	h.write(".codex/agents/rev.toml", "name = \"rev\"\ndescription = \"Reviews\"\ndeveloper_instructions = \"Review.\"\n")
	h.write(".codex/hooks.json", `{"hooks":{"Stop":[{"hooks":[{"type":"command","command":"echo a"},{"type":"command","command":"echo b"}]}]}}`)
	h.write(".claude/settings.json", "{\n  \"model\": \"opus\"\n}\n")
	return h, h.roots()
}

func TestCopyManyThenUndo(t *testing.T) {
	h, r := copyManyHome(t)
	before := tree(t, h.root)
	one := memberID(t, r, h.path(".codex/skills/one"))
	ids := []string{one, one, memberID(t, r, h.path(".codex/skills/two")), memberID(t, r, h.path(".codex/agents/rev.toml")), hookID(t, r, inventory.Codex, "echo a"), hookID(t, r, inventory.Codex, "echo b")}
	res := must(CopyMany(r, ids, "claude"))
	if res.Entry.Label != "Copied 2 skills, 1 agent and 2 hooks to Claude Code" || res.Entry.Count != 5 || res.AlsoReaders == nil {
		t.Fatalf("result %+v", res)
	}
	if !exists(h.path(".claude/skills/one/SKILL.md")) || !exists(h.path(".claude/skills/two/SKILL.md")) || !exists(h.path(".claude/agents/rev.md")) {
		t.Fatal("a copy is missing")
	}
	if text := h.read(".claude/settings.json"); strings.Count(text, "echo a") != 1 || strings.Count(text, "echo b") != 1 {
		t.Fatal(text)
	}
	if len(historyOf(t, r)) != 1 {
		t.Fatal("not one journal entry")
	}
	must(Undo(r, res.Entry.ID))
	after := tree(t, h.root)
	delete(after, ".claude/skills")
	delete(after, ".claude/agents")
	wantSameTree(t, before, after)
}

func TestCopyManyIsAllOrNothing(t *testing.T) {
	h, r := copyManyHome(t)
	h.write(".claude/skills/mine/SKILL.md", skillMd("mine", "claude's"))
	one, two := memberID(t, r, h.path(".codex/skills/one")), memberID(t, r, h.path(".codex/skills/two"))
	before := tree(t, h.root)
	for _, c := range []struct {
		name, to string
		ids      []string
		status   int
		says     string
	}{
		{"none", "claude", nil, coreerr.StatusBadRequest, "Pick at least one item"},
		{"unknown CLI", "gemini", []string{one}, coreerr.StatusBadRequest, msgNotAKnownCLI},
		{"one is there", "claude", []string{one, memberID(t, r, h.path(".claude/skills/mine"))}, coreerr.StatusConflict, "already has mine"},
		{"one is gone", "claude", []string{one, "codex:skill:local:nope"}, coreerr.StatusNotFound, msgRefreshList},
		{"a hook into Codex", "codex", []string{hookID(t, r, inventory.Codex, "echo a")}, coreerr.StatusBadRequest, "hooks into Codex"},
	} {
		_, err := CopyMany(r, c.ids, c.to)
		if msg := wantErr(t, err, c.status); !strings.Contains(msg, c.says) {
			t.Errorf("%s: %q", c.name, msg)
		}
	}
	wantSameTree(t, before, tree(t, h.root))

	// The hook file refuses after the skills are written: they go again.
	h.write(".claude/settings.json", "{")
	before = tree(t, h.root)
	_, err := CopyMany(r, []string{one, two, hookID(t, r, inventory.Codex, "echo a")}, "claude")
	wantErr(t, err, coreerr.StatusConflict)
	after := tree(t, h.root)
	wantSameTree(t, before, after)
	if len(historyOf(t, r)) != 0 {
		t.Fatal("a refusal left a journal entry")
	}
}

// Two folders can hold skills of other names whose copies would land in one place.
func TestCopyManyRefusesOnePlaceTwice(t *testing.T) {
	h := newHome(t)
	h.write(".codex/skills/foo/SKILL.md", skillMd("first", "a"))
	h.write(".agents/skills/foo/SKILL.md", skillMd("second", "b"))
	if err := os.MkdirAll(h.path(".claude"), 0o755); err != nil {
		t.Fatal(err)
	}
	r := h.roots()
	_, err := CopyMany(r, []string{memberID(t, r, h.path(".codex/skills/foo")), memberID(t, r, h.path(".agents/skills/foo"))}, "claude")
	if msg := wantErr(t, err, coreerr.StatusConflict); !strings.Contains(msg, "both be named foo") {
		t.Fatal(msg)
	}
	if exists(h.path(".claude/skills")) {
		t.Fatal("something was written")
	}
}

// The person was told who keeps each skill: when that changed meanwhile, nothing goes.
func TestRemoveManyRefusesWhatWasNotShown(t *testing.T) {
	h, r := twoCLIHome(t)
	h.write(".claude/skills/solo/SKILL.md", skillMd("solo", "only claude"))
	foo, solo := memberID(t, r, h.path(".claude/skills/foo")), memberID(t, r, h.path(".claude/skills/solo"))
	remove := func(expect ...ItemExpect) (RemoveManyResult, error) {
		return removeMany(context.Background(), r, []string{foo, solo}, false, expect)
	}
	before := tree(t, h.root)
	for _, expect := range [][]ItemExpect{
		{{ID: foo, Name: "foo"}, {ID: solo, Name: "solo"}},
		{{ID: foo, Name: "foo", StillHave: []string{"codex"}}, {ID: solo, Name: "solo", StillHave: []string{"codex"}}},
		{{ID: foo, Name: "bar", StillHave: []string{"codex"}}},
	} {
		_, err := remove(expect...)
		if msg := wantErr(t, err, coreerr.StatusConflict); !strings.Contains(msg, "changed since the list was read") {
			t.Fatal(msg)
		}
	}
	wantSameTree(t, before, tree(t, h.root))
	res := must(remove(ItemExpect{ID: foo, Name: "foo", StillHave: []string{"codex"}}, ItemExpect{ID: solo, Name: "solo"}))
	if res.Entry.Label != "Removed 2 skills from Claude Code" {
		t.Fatalf("%+v", res)
	}
	must(Undo(r, res.Entry.ID))
	wantSameTree(t, before, tree(t, h.root))
}

func TestCopyManyRefusesWhatOneCopyWould(t *testing.T) {
	h, r := copyManyHome(t)
	h.write(".codex/skills/uno/SKILL.md", skillMd("one", "the same name"))
	before := tree(t, h.root)
	_, err := CopyMany(r, []string{memberID(t, r, h.path(".codex/skills/one")), memberID(t, r, h.path(".codex/skills/uno"))}, "claude")
	wantErr(t, err, coreerr.StatusConflict)
	wantSameTree(t, before, tree(t, h.root))
}

// A project's hook copied into the global file would run in every project.
func TestCopyManyRefusesAHookOfTheTargetItself(t *testing.T) {
	h := newCopy(t)
	h.write("work/spacevibe-bench/.claude/settings.json", `{"hooks":{"Stop":[{"hooks":[{"type":"command","command":"echo project"}]}]}}`)
	before := h.tree()
	_, err := CopyMany(h.r, []string{hookID(t, h.r, inventory.Claude, "echo project")}, "claude")
	wantErr(t, err, coreerr.StatusConflict)
	wantSameTree(t, before, h.tree())
}
