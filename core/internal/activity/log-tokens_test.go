package activity

import (
	"context"
	"fmt"
	"math"
	"os"
	"path/filepath"
	"testing"

	"winch.spacevibe.dev/core/internal/goldentest"
	"winch.spacevibe.dev/core/internal/logs"
	"winch.spacevibe.dev/core/internal/pricing"
)

// The read for tokens alone skips most lines unparsed. It must report the same additions, folder and models as the whole
// fold, or a token history would change without a new FoldVersion.
func TestTokensOnlyAgreesWithTheWholeFold(t *testing.T) {
	type file struct {
		cli  CLI
		path string
	}
	var files []file
	home, err := goldentest.Materialize()
	if err != nil {
		t.Fatal(err)
	}
	for _, path := range logs.Walk(filepath.Join(home, ".claude", "projects")) {
		files = append(files, file{CLIClaude, path})
	}
	for _, path := range logs.Walk(filepath.Join(home, ".codex", "sessions")) {
		files = append(files, file{CLICodex, path})
	}
	if len(files) < 5 {
		t.Fatalf("the fixture home has only %d logs", len(files))
	}
	dir := t.TempDir()
	for name, log := range map[string]struct {
		cli  CLI
		text string
	}{
		"claude": {CLIClaude, `{"type":"assistant","timestamp":"2026-12-22T10:00:00Z","message":{"id":"a","model":"m1","usage":{"input_tokens":5,"output_tokens":1},"content":[{"type":"tool_use","id":"t1","name":"Read","input":{}}]}}
{"type":"user","cwd":"/not/this/one","message":{"content":[{"type":"tool_result","tool_use_id":"t1","content":"x"}]}}
{"type":"user","cwd":"/work/app","message":{"content":"hello"}}
{"type":"user","cwd":"/work/other","message":{"content":"the first folder stays"}}
{"type":"assistant","timestamp":"2026-12-22T10:00:01Z","message":{"id":"a","model":"m1","usage":{"input_tokens":5,"output_tokens":9}}}
{"type":"assistant","message":{"id":"b","model":"m2","content":[{"type":"text","text":"a model with no usage"}]}}
{"type":"assistant","timestamp":"2026-12-22T10:00:02Z","message":{"id":"c","model":"<synthetic>","usage":{"input_tokens":7}}}
{"type":"assistant","message":{"id":"broken","model":"m3","usage":{"input_tokens":7}}
{"type":"assistant","uuid":"u1","message":{"usage":{"input_tokens":3,"cache_creation_input_tokens":4,"cache_creation":{"ephemeral_1h_input_tokens":2}}}}
{"type":"worktree-state","worktreeSession":{"originalCwd":"/work/original"}}
`},
		"claude folder in a tracked result": {CLIClaude, `{"type":"assistant","message":{"id":"a","model":"m1","usage":{"input_tokens":5},"content":[{"type":"tool_use","id":"t1","name":"Bash","input":{"command":"ls"}}]}}
{"type":"user","cwd":"/work/app","message":{"content":[{"type":"tool_result","tool_use_id":"t1","content":"x"}]}}
{"type":"assistant","cwd":"/work/other","message":{"id":"b","model":"m1","usage":{"input_tokens":5}}}
`},
		"codex": {CLICodex, `{"timestamp":"2026-12-22T10:00:00Z","type":"session_meta","payload":{"id":"x"}}
{"timestamp":"2026-12-22T10:00:01Z","type":"turn_context","payload":{"model":"g1","cwd":"/work/app"}}
{"timestamp":"2026-12-22T10:00:02Z","type":"event_msg","payload":{"type":"token_count","info":{"total_token_usage":{"input_tokens":9,"cached_input_tokens":4,"output_tokens":2}}}}
{"timestamp":"2026-12-22T10:00:03Z","type":"response_item","payload":{"type":"function_call","name":"exec_command","call_id":"c","arguments":"{\"cmd\":\"echo '\\\"type\\\":\\\"token_count\\\"'\"}"}}
{"timestamp":"2026-12-22T10:00:04Z","type":"turn_context","payload":{"model":"g2","cwd":"/work/other"}}
{"timestamp":"2026-12-22T10:00:05Z","type":"event_msg","payload":{"type":"token_count","info":{"total_token_usage":{"input_tokens":19,"cached_input_tokens":4,"output_tokens":3}}}}
`},
	} {
		path := filepath.Join(dir, name+".jsonl")
		if err := os.WriteFile(path, []byte(log.text), 0o600); err != nil {
			t.Fatal(err)
		}
		files = append(files, file{log.cli, path})
	}

	read := func(f file, tokensOnly bool) string {
		st := newLogState(f.cli)
		st.tokensOnly = tokensOnly
		out := ""
		st.onUsage = func(model, id string, at float64, added pricing.Usage) {
			out += fmt.Sprintln(model, id, at, added)
		}
		ok, err := foldWhole(context.Background(), st, f.path, math.Inf(1))
		return out + fmt.Sprintln(st.metrics.Entries(), st.cwd, st.worktreeOriginal, ok, err)
	}
	used := 0
	for _, f := range files {
		whole := read(f, false)
		if got := read(f, true); got != whole {
			t.Errorf("%s: tokens only\n%swhole\n%s", filepath.Base(f.path), got, whole)
		}
		if len(whole) > 0 && whole[0] != '[' {
			used++
		}
	}
	if used < 4 {
		t.Fatalf("only %d logs had tokens", used)
	}
}

func timesOf(t *testing.T, cli CLI, text string) LogUse {
	t.Helper()
	path := filepath.Join(t.TempDir(), "log.jsonl")
	if err := os.WriteFile(path, []byte(text), 0o600); err != nil {
		t.Fatal(err)
	}
	use, ok, err := EachUsage(context.Background(), path, cli, math.Inf(1), func(string, string, string, float64, pricing.Usage) {})
	if !ok || err != nil {
		t.Fatal(ok, err)
	}
	return use
}

func TestClaudeReplyTimes(t *testing.T) {
	use := timesOf(t, CLIClaude, `{"type":"attachment","timestamp":"2026-12-22T09:59:50Z","cwd":"/w"}
{"type":"user","message":{"content":[{"type":"tool_result","content":"\"timestamp\":\"2020-01-01T00:00:00Z\" \\"}],"timestamp":"2020-01-01T00:00:00Z"},"timestamp":"2026-12-22T10:00:00Z"}
{"type":"attachment","timestamp":"2026-12-22T10:00:01Z"}
{"type":"assistant","timestamp":"2026-12-22T10:00:03Z","message":{"id":"a","model":"m","usage":{"output_tokens":200},"content":[{"type":"tool_use","input":{"type":"user"}}]}}
{"type":"user","timestamp":"2026-12-22T10:00:04Z","message":{"content":"a tool that ended while the reply went on"}}
{"type":"assistant","timestamp":"2026-12-22T10:00:05Z","message":{"id":"a","model":"m","usage":{"output_tokens":200}}}
{"type":"assistant","timestamp":"2026-12-22T10:00:06Z","message":{"id":"b","model":"m","usage":{"output_tokens":1}}}
{"type":"user","timestamp":"2026-12-22T10:10:00Z","message":{"content":"and then the Mac slept"}}
{"type":"assistant","timestamp":"2026-12-22T11:10:06Z","message":{"id":"c","model":"m","usage":{"output_tokens":1}}}
{"type":"cost-state","startTime":1797933588500}
`)
	got := ""
	for _, r := range use.Replies {
		got += fmt.Sprintln(r.ID, r.Wait, r.Took)
	}
	if want := "a 3000 5000\nb 2000 2000\nc 0 0\n"; got != want {
		t.Fatalf("got\n%swant\n%s", got, want)
	}
	if use.Start.MS != 1500 {
		t.Fatalf("start %+v", use.Start)
	}
	if again := timesOf(t, CLIClaude, `{"type":"user","timestamp":"2026-12-22T10:00:00Z"}
{"type":"cost-state","startTime":"2026-12-22T12:00:00Z"}
`); again.Start.MS != 0 {
		t.Fatalf("a resumed session has a start: %+v", again.Start)
	}
}

func TestCodexReplyTimes(t *testing.T) {
	use := timesOf(t, CLICodex, `{"timestamp":"2026-12-22T10:00:00.300Z","type":"session_meta","payload":{"timestamp":"2026-12-22T10:00:00Z"}}
{"timestamp":"2026-12-22T10:00:01Z","type":"event_msg","payload":{"type":"task_started"}}
{"timestamp":"2026-12-22T10:00:01Z","type":"turn_context","payload":{"model":"g"}}
{"timestamp":"2026-12-22T10:00:02Z","type":"event_msg","payload":{"type":"token_count","info":null}}
{"timestamp":"2026-12-22T10:00:05Z","type":"response_item","payload":{"type":"function_call","name":"x"}}
{"timestamp":"2026-12-22T10:01:00Z","type":"response_item","payload":{"type":"function_call_output"}}
{"timestamp":"2026-12-22T10:01:00Z","type":"event_msg","payload":{"type":"token_count","info":{"total_token_usage":{"input_tokens":9,"output_tokens":2}}}}
{"timestamp":"2026-12-22T10:01:07Z","type":"response_item","payload":{"type":"message","role":"assistant"}}
{"timestamp":"2026-12-22T10:01:07Z","type":"event_msg","payload":{"type":"token_count","info":{"total_token_usage":{"input_tokens":19,"output_tokens":4}}}}
{"timestamp":"2026-12-22T10:01:08Z","type":"event_msg","payload":{"type":"task_complete","time_to_first_token_ms":1234}}
`)
	got := ""
	for _, r := range use.Replies {
		got += fmt.Sprintln(r.Model, r.Wait, r.Took)
	}
	// The tool ran for 55 seconds, which are no part of the reply before it.
	if want := "g 1234 4000\ng 0 7000\n"; got != want || use.Start.MS != 1000 {
		t.Fatalf("start %v, got\n%swant\n%s", use.Start, got, want)
	}
}
