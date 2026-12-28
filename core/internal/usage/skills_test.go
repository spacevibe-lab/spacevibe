package usage

import (
	"encoding/json"
	"errors"
	"maps"
	"os"
	"path/filepath"
	"reflect"
	"slices"
	"strings"
	"testing"
)

const testDay = "2026-10-01"

// jsonText leaves < and > as they are, like both CLIs do.
func jsonText(v any) string {
	var out strings.Builder
	enc := json.NewEncoder(&out)
	enc.SetEscapeHTML(false)
	if err := enc.Encode(v); err != nil {
		panic(err)
	}
	return strings.TrimSpace(out.String())
}

func usesOf(parse func([]byte, *fileRecord, string), line string) (names, folders []string) {
	rec := newFileRecord()
	for _, one := range strings.Split(line, "\n") {
		parse([]byte(one), &rec, "2026-01-01")
	}
	rec.settleAwaiting()
	for _, days := range rec.Skill {
		if !reflect.DeepEqual(days, []string{testDay}) {
			names = append(names, "wrong day "+strings.Join(days, ","))
		}
	}
	return append(names, slices.Sorted(maps.Keys(rec.Skill))...), slices.Sorted(maps.Keys(rec.SkillAt))
}

// The shapes Claude Code 2.1.358 writes, and those that only mention a skill.
func TestClaudeSkillLines(t *testing.T) {
	type object = map[string]any
	line := func(kind string, content any, extra object) string {
		record := object{"type": kind, "timestamp": testDay + "T10:00:00.000Z", "message": object{"role": kind, "content": content}}
		maps.Copy(record, extra)
		return jsonText(record)
	}
	text := func(s string) object { return object{"type": "text", "text": s} }
	meta := object{"isMeta": true}
	const loaded = "Base directory for this skill: /repo/.claude/skills/deploy\n\n# Deploy\nSee <command-name>/other</command-name>"
	for name, c := range map[string]struct {
		line   string
		names  []string
		folder string
	}{
		"tool call":                  {`{"type":"assistant","timestamp":"2026-10-01T10:00:00Z","message":{"content":[{"type":"tool_use","name":"Skill","input":{"skill":"acme:deploy"}}]}}`, []string{"deploy"}, ""},
		"tool call, other key order": {`{"type":"assistant","timestamp":"2026-10-01T10:00:00Z","message":{"content":[{"type":"tool_use","name":"Skill","input":{"args":"x","skill":"deploy"}}]}}`, []string{"deploy"}, ""},
		"other tool":                 {line("assistant", []any{object{"type": "tool_use", "name": "Bash", "input": object{"command": `echo '"name":"Skill","input":{"skill":"no"'`, "x": "Skill"}}}, nil), nil, ""},
		"loaded, text":               {line("user", loaded, meta), []string{"deploy"}, "/repo/.claude/skills/deploy"},
		"loaded, block":              {line("user", []any{text(loaded)}, meta), []string{"deploy"}, "/repo/.claude/skills/deploy"},
		"loaded for a subagent": {line("user", []any{text("<command-message>audit</command-message>\n<command-name>audit</command-name>"),
			text("Base directory for this skill: /h/.claude/skills/audit\n\nx")}, meta), []string{"audit"}, "/h/.claude/skills/audit"},
		"typed command":          {line("user", "<command-message>deploy</command-message>\n<command-name>/deploy</command-name>\n<command-args></command-args>", nil), []string{"deploy"}, ""},
		"typed command, older":   {line("user", "<command-name>/acme:deploy</command-name>", nil), []string{"deploy"}, ""},
		"pasted by the person":   {line("user", loaded, nil), nil, ""},
		"quoted in a prompt":     {line("user", "what does <command-name>/deploy</command-name> do?", nil), nil, ""},
		"quoted in a result":     {line("user", []any{object{"type": "tool_result", "content": "<command-name>/deploy</command-name>"}}, nil), nil, ""},
		"quoted by the model":    {line("assistant", []any{text("<command-name>/deploy</command-name>")}, nil), nil, ""},
		"text blocks in results": {line("user", []any{object{"type": "tool_result", "content": []any{text(loaded)}}}, meta), nil, ""},
		"cut line":               {line("user", loaded, meta)[:150], nil, ""},
	} {
		names, folders := usesOf(claudeLine, c.line)
		if !slices.Equal(names, c.names) || strings.Join(folders, ",") != c.folder {
			t.Errorf("%s: names %q folders %q, want %q %q", name, names, folders, c.names, c.folder)
		}
	}
}

// The shapes Codex 0.180.0 writes. A command that names a skill's file counts, whatever it does; only the record of the
// finished command tells the folder ("x" alone in folders: a use whose folder is unknown).
func TestCodexSkillLines(t *testing.T) {
	type object = map[string]any
	line := func(kind string, payload object) string {
		return jsonText(object{"timestamp": testDay + "T10:00:00.000Z", "type": kind, "payload": payload})
	}
	call := func(id, command string) string {
		return line("response_item", object{"type": "function_call", "name": "exec_command", "call_id": id, "arguments": jsonText(object{"cmd": command})})
	}
	read := func(file string) object { return object{"type": "read", "name": "SKILL.md", "path": file} }
	done := func(id, command string, parsed ...any) string {
		return line("event_msg", object{"type": "item_completed", "item": object{"type": "CommandExecution", "id": id, "cwd": "file:///my%20repo",
			"command": []string{"/bin/bash", "-lc", command}, "parsed_cmd": parsed, "aggregated_output": "skills/printed/SKILL.md"}})
	}
	message := func(role, text string) string {
		return line("response_item", object{"type": "message", "role": role, "content": []any{object{"type": "input_text", "text": text}}})
	}
	const named = "<skill>\n<name>Review it</name>\n<path>/h/.codex/skills/review/SKILL.md</path>\n# Review\n</skill>"
	const relative = "cat .agents/skills/x/SKILL.md"
	x := []string{"x"}
	for name, c := range map[string]struct {
		lines   []string
		names   []string
		folders string
	}{
		"call alone":                           {[]string{call("1", "cat /a/skills/x/SKILL.md")}, x, "x"},
		"call and its record":                  {[]string{call("1", relative), done("1", relative, read(".agents/skills/x/SKILL.md"))}, x, "/my repo/.agents/skills/x"},
		"record alone":                         {[]string{done("1", relative, read(".agents/skills/x/SKILL.md"))}, x, "/my repo/.agents/skills/x"},
		"another call's record":                {[]string{call("1", "cat $A/skills/x/SKILL.md"), done("2", relative, read(".agents/skills/x/SKILL.md"))}, x, "/my repo/.agents/skills/x,x"},
		"record without a read":                {[]string{call("1", relative), done("1", relative, object{"type": "unknown", "cmd": relative})}, x, "x"},
		"record of a path the shell completes": {[]string{done("1", "cat ~/.codex/skills/x/SKILL.md", read("~/.codex/skills/x/SKILL.md"))}, x, "x"},
		"record of a path with a space":        {[]string{done("1", "cat it", read("/My Projects (1)/skills/x/SKILL.md"))}, x, "/My Projects (1)/skills/x"},
		"record of another file":               {[]string{done("1", "cat /a/skills/x/notes.md", read("/a/skills/x/notes.md"))}, nil, ""},
		"record of a URL":                      {[]string{done("1", "cat https://user:hunter2@host/skills/x/SKILL.md", read("https://user:hunter2@host/skills/x/SKILL.md"))}, x, "x"},
		"record of a URL, no skill":            {[]string{done("1", "cat https://user:hunter2@host/SKILL.md", read("https://user:hunter2@host/SKILL.md"))}, nil, ""},
		"record of another host":               {[]string{done("1", "cat u:hunter2@h:/skills/x/SKILL.md", read("u:hunter2@h:/skills/x/SKILL.md"))}, x, "x"},
		"record of no skill":                   {[]string{done("1", "cat ~/proj/SKILL.md $P/SKILL.md", read("~/proj/SKILL.md"), read("$P/SKILL.md"))}, nil, ""},
		"record alone, without a read":         {[]string{done("1", relative, object{"type": "unknown", "cmd": relative})}, x, "x"},
		"record of a folder gone into":         {[]string{done("1", "cd ~/.codex/skills/x && cat SKILL.md", read("~/.codex/skills/x/SKILL.md"))}, x, "x"},
		"record of an odd name":                {[]string{done("1", "cat it", read("~/.codex/skills/my skill/SKILL.md"))}, []string{"my skill"}, "my skill"},
		"record of a name with a dot":          {[]string{call("1", "cat ~/.codex/skills/v1.2/SKILL.md")}, []string{"v1.2"}, "v1.2"},
		"record beside another copy":           {[]string{done("1", "cd /a/skills/x && head SKILL.md /b/skills/x/SKILL.md", read("/a/skills/x/SKILL.md"))}, x, "/a/skills/x,x"},
		"record of a joined host":              {[]string{done("1", "cat it", read("/repo/u:hunter2@h:/skills/x/SKILL.md"), read("//u:hunter2@h/skills/x/SKILL.md"))}, x, "x"},
		"record of the first of two":           {[]string{call("1", "head -n 80 /a/skills/x/SKILL.md /b/skills/x/SKILL.md"), done("1", "head -n 80 /a/skills/x/SKILL.md /b/skills/x/SKILL.md", read("/a/skills/x/SKILL.md"))}, x, "/a/skills/x,x"},
		"two in one":                           {[]string{call("1", "cat /a/skills/x/SKILL.md; head -5 /a/skills/y/SKILL.md")}, []string{"x", "y"}, "x,y"},
		"inside another command":               {[]string{call("1", `echo "$(cat /a/skills/x/SKILL.md)"`)}, x, "x"},
		"a list of files":                      {[]string{call("1", "xargs cat <<'EOF'\n/a/skills/x/SKILL.md\nEOF")}, x, "x"},
		"a URL with a password":                {[]string{call("1", "curl https://user:hunter2@host/skills/x/SKILL.md")}, x, "x"},
		"custom tool":                          {[]string{line("response_item", object{"type": "custom_tool_call", "name": "exec", "input": "tools.read(`/a/skills/x/SKILL.md`)"})}, x, "x"},
		"patched":                              {[]string{line("response_item", object{"type": "custom_tool_call", "name": "apply_patch", "input": "*** Update File: skills/x/SKILL.md"})}, nil, ""},
		"named with $":                         {[]string{message("user", named)}, []string{"review"}, "/h/.codex/skills/review"},
		"quoted in a prompt":                   {[]string{message("user", "why is "+named)}, nil, ""},
		"said by the model":                    {[]string{message("assistant", named)}, nil, ""},
		"output of a command":                  {[]string{line("response_item", object{"type": "function_call_output", "output": "cat skills/x/SKILL.md"})}, nil, ""},
	} {
		names, folders := usesOf(codexLine, strings.Join(c.lines, "\n"))
		if !slices.Equal(names, c.names) || strings.Join(folders, ",") != c.folders {
			t.Errorf("%s: names %q folders %q, want %q %q", name, names, folders, c.names, c.folders)
		}
	}
}

// Use goes to the copy whose folder the session names. A session that names none, or one that is no known copy, counts for
// every copy, so that no copy reads as never used by mistake.
func TestSkillAt(t *testing.T) {
	h := newTempHome(t)
	loaded := func(day, dir string) string {
		return `{"type":"user","isMeta":true,"timestamp":"` + day + `T10:00:00Z","message":{"content":"Base directory for this skill: ` + dir + `\n\nx"}}`
	}
	h.write(".claude/projects/p/s1.jsonl", lines(loaded("2026-10-01", "/a/skills/x"), loaded("2026-10-02", "/a/skills/x")))
	h.write(".claude/projects/p/s2.jsonl", loaded("2026-10-03", "/moved/skills/x"))
	h.write(".claude/projects/p/s3.jsonl", `{"type":"assistant","timestamp":"2026-10-04T10:00:00Z","message":{"content":[{"type":"tool_use","name":"Skill","input":{"skill":"x"}}]}}`)
	// One session that read a copy by its path and one by a path that is not known.
	h.write(".codex/sessions/2026/10/rollout-a.jsonl", codexCall("2026-10-05", "x")+"\n"+
		`{"timestamp":"2026-10-05T10:00:00Z","type":"event_msg","payload":{"type":"item_completed","item":{"type":"CommandExecution","parsed_cmd":[{"type":"read","path":"/a/skills/x/SKILL.md"}]}}}`)
	codex := scan(t, h).Totals.Codex
	for _, own := range []string{"/a/skills/x", "/b/skills/x"} {
		if n := codex.SkillAt("x", func(dir string) bool { return dir == own }, func(string) bool { return true }); n.Sessions != 1 {
			t.Errorf("codex %s = %+v, want one session", own, n)
		}
	}
	use := func(own string) NameUsage {
		known := []string{"/a/skills/x", "/b/skills/x"}
		totals := scan(t, h).Totals.Claude // the second scan reads the cache
		return totals.SkillAt("x", func(dir string) bool { return dir == own }, func(dir string) bool { return slices.Contains(known, dir) })
	}
	if got, want := use("/a/skills/x"), (NameUsage{Sessions: 3, Days: []string{"2026-10-01", "2026-10-02", "2026-10-03", "2026-10-04"}, Last: ptr("2026-10-04")}); !reflect.DeepEqual(got, want) {
		t.Errorf("a = %+v, want %+v", got, want)
	}
	if got, want := use("/b/skills/x"), (NameUsage{Sessions: 2, Days: []string{"2026-10-03", "2026-10-04"}, Last: ptr("2026-10-04")}); !reflect.DeepEqual(got, want) {
		t.Errorf("b = %+v, want %+v", got, want)
	}
}

// A cache cut short keeps the entries before the cut, stays on disk under another name, and is reported.
func TestDamagedCacheIsKept(t *testing.T) {
	h := newTempHome(t)
	call := func(name string) string {
		return `{"type":"assistant","timestamp":"2026-10-01T10:00:00Z","message":{"content":[{"type":"tool_use","name":"Skill","input":{"skill":"` + name + `"}}]}}`
	}
	first, second := h.write(".claude/projects/p/a.jsonl", call("one")), h.write(".claude/projects/p/b.jsonl", call("two"))
	if r := scan(t, h); len(r.Problems) != 0 {
		t.Fatalf("problems = %q", r.Problems)
	}
	raw, err := os.ReadFile(CachePath(h.data()))
	if err != nil {
		t.Fatal(err)
	}
	cut := raw[:len(raw)-20]
	h.write(".spacevibe/usage-cache.json", string(cut))
	for _, gone := range []string{first, second} {
		if err := os.Remove(gone); err != nil {
			t.Fatal(err)
		}
	}
	for range 2 { // the scan that finds it, and the next one
		r := scan(t, h)
		if r.Totals.Claude.Skill["one"].Sessions != 1 {
			t.Errorf("the entry before the cut is lost: %+v", r.Totals.Claude.Skill)
		}
		if len(r.Problems) != 1 || !strings.Contains(r.Problems[0], damagedPrefix) || !slices.Equal(r.Unreadable, []CLI{Claude, Codex}) {
			t.Errorf("problems %q unreadable %v", r.Problems, r.Unreadable)
		}
	}
	kept, _ := filepath.Glob(filepath.Join(h.data(), damagedPrefix+"*"))
	if len(kept) != 1 {
		t.Fatalf("damaged copies = %q", kept)
	}
	if got, _ := os.ReadFile(kept[0]); string(got) != string(cut) {
		t.Error("the damaged copy changed")
	}
	if err := os.Remove(kept[0]); err != nil {
		t.Fatal(err)
	}
	if r := scan(t, h); len(r.Problems) != 0 || len(r.Unreadable) != 0 {
		t.Errorf("after deleting the copy: %q %v", r.Problems, r.Unreadable)
	}
}

// A core that dies after it set the damaged cache aside leaves both names; the next one goes on from there.
func TestDamagedCacheAfterACrash(t *testing.T) {
	h := newTempHome(t)
	h.write(".claude/projects/p/a.jsonl", attach("2026-10-01", map[string]any{"type": "hook_success", "hookEvent": "Stop", "command": "c"}))
	h.write(".claude/projects/p/b.jsonl", `{"type":"user"}`)
	scan(t, h)
	raw, err := os.ReadFile(CachePath(h.data()))
	if err != nil {
		t.Fatal(err)
	}
	h.write(".spacevibe/usage-cache.json", string(raw[:len(raw)-20]))
	if err := errors.Join(os.Remove(h.path(".claude/projects/p/a.jsonl")), os.Remove(h.path(".claude/projects/p/b.jsonl"))); err != nil {
		t.Fatal(err)
	}
	if !setAside(h.data()) || !setAside(h.data()) {
		t.Fatal("not set aside")
	}
	r := scan(t, h)
	if len(r.Totals.Claude.Hook) != 1 || len(r.Problems) != 1 {
		t.Errorf("hooks %v problems %q", r.Totals.Claude.Hook, r.Problems)
	}
	if names, err := damagedCaches(h.data()); err != nil || len(names) != 1 {
		t.Errorf("damaged copies = %q, %v", names, err)
	}
	if cache, stuck := loadCacheReporting(h.data()); stuck || len(cache) != 1 {
		t.Errorf("the cache was not repaired: %v %v", cache, stuck)
	}
}

// A damaged cache that cannot be set aside is reported on every scan.
func TestDamagedCacheThatStays(t *testing.T) {
	if os.Getuid() == 0 {
		t.Skip("root may write in any folder")
	}
	h := newTempHome(t)
	h.write(".claude/projects/p/a.jsonl", `{"type":"user"}`)
	h.write(".spacevibe/usage-cache.json", "{ cut")
	if err := os.Chmod(h.data(), 0o500); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.Chmod(h.data(), 0o700) })
	if rememberInCache(h.data(), map[string]ArchivedLog{}) {
		t.Error("records count as kept in a cache that cannot be written over")
	}
	for range 2 {
		if r := scan(t, h); len(r.Problems) != 1 || !strings.Contains(r.Problems[0], "could not be set aside") || len(r.Unreadable) != 2 {
			t.Errorf("problems %q unreadable %v", r.Problems, r.Unreadable)
		}
	}
}

// A damaged cache behind a link to another volume, where no hard link can be made, is set aside like any other.
func TestDamagedCacheOnAnotherVolume(t *testing.T) {
	h := newTempHome(t)
	h.write(".claude/projects/p/a.jsonl", `{"type":"user"}`)
	other, err := os.MkdirTemp("/dev/shm", "winch-test-")
	if err != nil {
		t.Skip("no second volume")
	}
	t.Cleanup(func() { _ = os.RemoveAll(other) })
	target := filepath.Join(other, "cache.json")
	if err := os.WriteFile(target, []byte("{ cut"), 0o600); err != nil {
		t.Fatal(err)
	}
	h.write(".spacevibe/other", "")
	if err := os.Symlink(target, CachePath(h.data())); err != nil {
		t.Fatal(err)
	}
	for range 2 {
		if r := scan(t, h); len(r.Problems) != 1 || !strings.Contains(r.Problems[0], damagedPrefix) {
			t.Errorf("problems %q", r.Problems)
		}
	}
	names, _ := damagedCaches(h.data())
	if len(names) != 1 {
		t.Fatalf("damaged copies = %q", names)
	}
	if got, _ := os.ReadFile(names[0]); string(got) != "{ cut" {
		t.Errorf("the damaged copy holds %q", got)
	}
}

// A cache that cannot be opened is reported and never written over.
func TestUnreadableCacheStays(t *testing.T) {
	h := newTempHome(t)
	h.write(".claude/projects/p/a.jsonl", `{"type":"user"}`)
	inside := h.write(".spacevibe/usage-cache.json/file", "x")
	if r := scan(t, h); len(r.Problems) != 1 || !strings.Contains(r.Problems[0], "could not be read") || len(r.Unreadable) != 2 {
		t.Errorf("problems %q unreadable %v", r.Problems, r.Unreadable)
	}
	if _, err := os.Stat(inside); err != nil {
		t.Error(err)
	}
}
