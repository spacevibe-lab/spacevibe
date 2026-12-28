package inventory

import (
	"os"
	"reflect"
	"slices"
	"testing"
)

// A project is found through a session that started inside it, through Claude Code's copy of it, and through Claude Code's
// own list when its logs are gone.
func TestProjectsBeyondTheLogFolders(t *testing.T) {
	h := newTempHome(t)
	log := func(folder, cwd string) {
		h.write(".claude/projects/"+folder+"/s.jsonl", `{"type":"user","cwd":"`+h.path(cwd)+`"}`)
	}
	project := func(path string, repository bool) {
		h.write(path+"/.claude/skills/one/SKILL.md", skillFile("one"))
		if repository {
			h.write(path+"/.git/HEAD", "ref: refs/heads/main\n")
		}
	}
	project("work/mono", true)
	project("work/mono/packages", false)
	log("-mono-api", "work/mono/packages/api/src") // that folder is gone since
	project("work/copied", true)
	log("-copied", "work/copied/.claude/worktrees/fix/packages/x")
	project("work/quiet", false)
	project("work/loose", false)
	h.write("work/loose/inner/file", "") // no repository, so Claude Code does not look above it
	log("-loose", "work/loose/inner")
	h.write(".claude/.claude.json", `{"projects":{"`+h.path("work/quiet")+`":{"allowedTools":[]},"`+h.path("work/gone")+`":{},"`+h.path("")+`":{},"relative":{}}}`)

	want := []string{h.path("work/mono/packages"), h.path("work/mono"), h.path("work/copied"), h.path("work/quiet")}
	got := DiscoverProjects(h.roots())
	if !reflect.DeepEqual(slices.Sorted(slices.Values(got)), slices.Sorted(slices.Values(want))) {
		t.Errorf("projects = %q, want %q", got, want)
	}
	for _, bad := range []string{"{ broken", `{"projects":[1]}`, `[]`} {
		h.write(".claude/.claude.json", bad)
		if got := DiscoverProjects(h.roots()); !reflect.DeepEqual(slices.Sorted(slices.Values(got)), slices.Sorted(slices.Values(want[:3]))) {
			t.Errorf("with %s: projects = %q", bad, got)
		}
	}
	if err := os.Remove(h.path(".claude/.claude.json")); err != nil {
		t.Fatal(err)
	}
	if got := DiscoverProjects(h.roots()); len(got) != 3 {
		t.Errorf("without the file: projects = %q", got)
	}
}
