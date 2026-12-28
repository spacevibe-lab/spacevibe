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

// The shapes Codex 0.180.0 writes. Every read command counts; what moves, searches or edits a skill file does not.
func TestCodexSkillLines(t *testing.T) {
	type object = map[string]any
	line := func(kind string, payload object) string {
		return jsonText(object{"timestamp": testDay + "T10:00:00.000Z", "type": kind, "payload": payload})
	}
	call := func(arguments object) string {
		return line("response_item", object{"type": "function_call", "name": "exec_command", "arguments": jsonText(arguments)})
	}
	shell := func(command string) string { return call(object{"cmd": command, "workdir": "/repo"}) }
	done := func(item object) string {
		item["type"], item["cwd"] = "CommandExecution", "file:///my%20repo"
		return line("event_msg", object{"type": "item_completed", "item": item})
	}
	message := func(role, text string) string {
		return line("response_item", object{"type": "message", "role": role, "content": []any{object{"type": "input_text", "text": text}}})
	}
	const named = "<skill>\n<name>Review it</name>\n<path>/h/.codex/skills/review/SKILL.md</path>\n# Review\n</skill>"
	x := []string{"x"}
	for name, c := range map[string]struct {
		line   string
		names  []string
		folder string
	}{
		"relative":                {shell("cat .agents/skills/x/SKILL.md"), x, "/repo/.agents/skills/x"},
		"absolute, quoted":        {shell(`sed -n '1,200p' "/h/.codex/skills/x/SKILL.md"`), x, "/h/.codex/skills/x"},
		"after cd":                {shell("cd api && cat .agents/skills/x/SKILL.md"), x, "/repo/api/.agents/skills/x"},
		"after cd elsewhere":      {shell("cd ~/w && cat .agents/skills/x/SKILL.md"), x, "x"},
		"after two cds":           {shell("cd a; cd b; cat .agents/skills/x/SKILL.md"), x, "x"},
		"over two lines":          {shell("cat \\\n  /a/skills/x/SKILL.md"), x, "/a/skills/x"},
		"in a subshell":           {shell("(cat /a/skills/x/SKILL.md)"), x, "/a/skills/x"},
		"in backquotes":           {shell("echo `cat /a/skills/x/SKILL.md`"), x, "/a/skills/x"},
		"a scoped package":        {shell("cat /a/node_modules/@acme/p/skills/x/SKILL.md"), x, "/a/node_modules/@acme/p/skills/x"},
		"named in a commit":       {shell("git commit -m 'Edit `skills/x/SKILL.md` (skills/x/SKILL.md)'"), nil, ""},
		"searched, a group":       {shell("rg -n 'foo(bar)' /a/skills/x/SKILL.md"), nil, ""},
		"found and removed":       {shell("find /a/skills/x/SKILL.md -exec rm {} +; ls /a/skills/y/SKILL.md | xargs -0 rm"), nil, ""},
		"list of arguments":       {call(object{"command": []string{"bash", "-lc", "cat /h/skills/x/SKILL.md"}}), x, "/h/skills/x"},
		"two in one":              {shell("cat /a/skills/x/SKILL.md; head -5 /a/skills/y/SKILL.md"), []string{"x", "y"}, "/a/skills/x,/a/skills/y"},
		"unknown program":         {shell("python3 -c 'print(open(\"/a/skills/x/SKILL.md\").read())'"), x, "/a/skills/x"},
		"read, then copied":       {shell("cat /a/skills/x/SKILL.md > /tmp/copy"), x, "/a/skills/x"},
		"in a loop":               {shell("if true; then cat /a/skills/x/SKILL.md; fi"), x, "/a/skills/x"},
		"piped to a search":       {shell("cat /a/skills/x/SKILL.md | grep name"), x, "/a/skills/x"},
		"a folder of the shell's": {shell("cat ~/.codex/skills/x/SKILL.md $HOME/skills/y/SKILL.md"), []string{"x", "y"}, "x,y"},
		"inside another command":  {shell(`echo "$(cat /a/skills/x/SKILL.md)"`), x, "/a/skills/x"},
		"redirected into one":     {shell("printf '%s' \"$(< /a/skills/x/SKILL.md)\""), x, "/a/skills/x"},
		"handed to xargs":         {shell("echo /a/skills/x/SKILL.md | xargs cat"), x, "/a/skills/x"},
		"handed on by find":       {shell("find /a/skills/x/SKILL.md -exec cat {} +"), x, "/a/skills/x"},
		"read beside a patch":     {shell("cat /a/skills/x/SKILL.md\napply_patch <<'EOF'\n*** Begin Patch\n*** Update File: skills/y/SKILL.md\n*** End Patch\nEOF"), x, "/a/skills/x"},
		"a URL with a token":      {shell("curl -s https://user:hunter2@host/r/skills/x/SKILL.md 'https://h/raw?token=hunter2/skills/x/SKILL.md'"), nil, ""},
		"parsed, a path with a space": {done(object{"command": "cat it", "parsed_cmd": []any{object{"type": "read", "path": "/My Projects (1)/skills/x/SKILL.md"}}}),
			x, "/My Projects (1)/skills/x"},
		"call, then its record": {call(object{"cmd": "cat .agents/skills/x/SKILL.md"}) + "\n" +
			done(object{"command": "cat it", "parsed_cmd": []any{object{"type": "read", "path": ".agents/skills/x/SKILL.md"}}}), x, "/my repo/.agents/skills/x"},
		"parsed, a URL":            {done(object{"command": "it", "parsed_cmd": []any{object{"type": "read", "path": "https://user:hunter2@host/skills/x/SKILL.md"}}}), nil, ""},
		"parsed, my-skills":        {done(object{"command": "it", "parsed_cmd": []any{object{"type": "read", "path": "/a/my-skills/x/SKILL.md"}}}), x, "/a/my-skills/x"},
		"parsed, another file":     {done(object{"command": "cat it", "parsed_cmd": []any{object{"type": "read", "path": "/a/skills/x/notes.md"}}}), nil, ""},
		"parsed, unknown but read": {done(object{"command": []string{"bash", "-lc", "cat /a/skills/x/SKILL.md"}, "parsed_cmd": []any{object{"type": "unknown"}}}), x, "/a/skills/x"},
		"removed":                  {shell("rm -f /a/skills/x/SKILL.md"), nil, ""},
		"moved":                    {shell("sudo mv /a/skills/x/SKILL.md /b/skills/y/SKILL.md"), nil, ""},
		"searched":                 {shell("cd /a && LC_ALL=C grep -n name skills/x/SKILL.md"), nil, ""},
		"written":                  {shell("cat > /a/skills/x/SKILL.md <<'EOF'\n# X\nEOF"), nil, ""},
		"edited in place":          {shell("sed -i '' s/a/b/ /a/skills/x/SKILL.md"), nil, ""},
		"committed":                {shell("git add skills/x/SKILL.md"), nil, ""},
		"patched by command":       {shell("apply_patch <<'EOF'\n*** Begin Patch\n*** Update File: skills/x/SKILL.md\nEOF"), nil, ""},
		"patched": {line("response_item", object{"type": "custom_tool_call", "name": "apply_patch",
			"input": "*** Begin Patch\n*** Update File: skills/x/SKILL.md"}), nil, ""},
		"custom tool": {line("response_item", object{"type": "custom_tool_call", "name": "shell", "input": "cat /a/skills/x/SKILL.md"}), x, "/a/skills/x"},
		"parsed read": {done(object{"command": "cat it", "parsed_cmd": []any{object{"type": "read", "path": ".agents/skills/x/SKILL.md"}}}),
			x, "/my repo/.agents/skills/x"},
		"parsed, no read":     {done(object{"command": "wc -l skills/x/SKILL.md", "parsed_cmd": []any{object{"type": "unknown", "cmd": "wc -l skills/x/SKILL.md"}}}), nil, ""},
		"not parsed":          {done(object{"command": "cat /a/skills/x/SKILL.md"}), x, "/a/skills/x"},
		"named with $":        {message("user", named), []string{"review"}, "/h/.codex/skills/review"},
		"quoted in a prompt":  {message("user", "why is "+named), nil, ""},
		"said by the model":   {message("assistant", named), nil, ""},
		"output of a command": {line("response_item", object{"type": "function_call_output", "output": "cat skills/x/SKILL.md"}), nil, ""},
		"another file of it":  {shell("cat /a/skills/x/notes.md"), nil, ""},
	} {
		names, folders := usesOf(codexLine, c.line)
		if !slices.Equal(names, c.names) || strings.Join(folders, ",") != c.folder {
			t.Errorf("%s: names %q folders %q, want %q %q", name, names, folders, c.names, c.folder)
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
		`{"timestamp":"2026-10-05T10:00:00Z","type":"response_item","payload":{"type":"function_call","arguments":"{\"cmd\":\"cat /a/skills/x/SKILL.md\"}"}}`)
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
	for range 2 {
		if r := scan(t, h); len(r.Problems) != 1 || !strings.Contains(r.Problems[0], "could not be set aside") || len(r.Unreadable) != 2 {
			t.Errorf("problems %q unreadable %v", r.Problems, r.Unreadable)
		}
	}
}

// A damaged cache behind a link is set aside like any other.
func TestDamagedCacheBehindALink(t *testing.T) {
	h := newTempHome(t)
	h.write(".claude/projects/p/a.jsonl", `{"type":"user"}`)
	target := h.write("elsewhere/cache.json", "{ cut")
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
