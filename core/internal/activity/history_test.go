package activity

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"winch.spacevibe.dev/core/internal/hashes"
)

// failedDaysAgo writes a finished session with one failed command and gives its log that age.
func failedDaysAgo(t *testing.T, sb *sandbox, n int, command string, days float64) string {
	t.Helper()
	at := activityNowMs - days*dayMs
	c := claudeRecords{cwd: "/work/app", session: activitySid(n)}
	path := sb.claudeLog("/work/app", activitySid(n), []obj{
		c.tool(command, "Bash", obj{"command": command}, at-1000),
		c.result(command, "Exit code 1\nerror: "+command, true, at),
	}, 0)
	when := time.UnixMilli(int64(at))
	if err := os.Chtimes(path, when, when); err != nil {
		t.Fatal(err)
	}
	return path
}

// Many newer logs, most of them of subagents, do not push a failure of the last 14 days out of the list: it comes with a
// later read, and until then the report says how many logs are still to be read.
func TestHistoryReachesFourteenDays(t *testing.T) {
	sb := newSandbox(t)
	failedDaysAgo(t, sb, 1, "old-one", 10)
	failedDaysAgo(t, sb, 2, "too-old", 15)
	failedDaysAgo(t, sb, 3, "new-one", 1)
	sub := filepath.Join(sb.roots.Claude.Logs, "-work-app", activitySid(3), "subagents")
	if err := os.MkdirAll(sub, 0o755); err != nil {
		t.Fatal(err)
	}
	when := time.UnixMilli(int64(activityNowMs - 2*dayMs))
	for i := range 8 {
		path := filepath.Join(sub, "agent-"+activityUUID(i)+".jsonl")
		if err := os.WriteFile(path, []byte("{}\n"), 0o644); err != nil {
			t.Fatal(err)
		}
		if err := os.Chtimes(path, when, when); err != nil {
			t.Fatal(err)
		}
	}
	opts := DefaultOptions()
	opts.HistoryBatch = 4
	e := NewEngine()
	read := func() Report {
		t.Helper()
		report, err := e.Read(context.Background(), sb.roots, activityNow, newFakeProc(nil, nil, nil), opts)
		if err != nil {
			t.Fatal(err)
		}
		return report
	}
	titles := func(r Report) (out []string) {
		for _, f := range r.Failures {
			out = append(out, f.Title)
		}
		return out
	}
	for i, want := range []struct {
		logs, pending, failures int
	}{{4, 6, 1}, {8, 2, 1}, {10, 0, 2}, {10, 0, 2}} {
		r := read()
		if r.Stats.Logs != want.logs || r.Stats.Pending != want.pending || len(r.Failures) != want.failures {
			t.Errorf("read %d: %+v, failures %q, want %+v", i+1, r.Stats, titles(r), want)
		}
	}
	opts.MaxHistoryFiles = 9
	if r := read(); r.Stats.Skipped != 1 || len(r.Failures) != 1 {
		t.Errorf("past the cap: %+v, failures %q", r.Stats, titles(r))
	}
}

// The command of a failure in an old log is found on an engine that has read nothing yet.
func TestCommandReadsAllHistory(t *testing.T) {
	sb := newSandbox(t)
	for i, command := range []string{"new", "newer", "old"} {
		failedDaysAgo(t, sb, i+1, command, float64(i+1))
	}
	opts := DefaultOptions()
	opts.HistoryBatch = 1
	s := NewService(sb.roots, newFakeProc(nil, nil, nil), opts, func() time.Time { return activityNow })
	if got, err := s.Command(context.Background(), CLIClaude, KindCommand, hashes.Sha("old")); err != nil || got.Command != "old" {
		t.Errorf("%+v, %v", got, err)
	}
	if _, err := s.Command(context.Background(), CLIClaude, KindCommand, "none"); stopStatusOf(err) != 404 {
		t.Errorf("no such row: %v", err)
	}
}

// A log that has not changed is not opened again; one that was written since is.
func TestSettledHistoryIsReadAgainWhenWritten(t *testing.T) {
	sb := newSandbox(t)
	path := failedDaysAgo(t, sb, 1, "first", 1)
	e := NewEngine()
	read := func() Report {
		t.Helper()
		report, err := e.Read(context.Background(), sb.roots, activityNow, newFakeProc(nil, nil, nil), DefaultOptions())
		if err != nil {
			t.Fatal(err)
		}
		return report
	}
	read()
	if entry := e.cache[path]; !entry.settled {
		t.Error("a log written a day ago is opened on every read")
	}
	c := claudeRecords{cwd: "/work/app", session: activitySid(1)}
	f, err := os.OpenFile(path, os.O_APPEND|os.O_WRONLY, 0)
	if err != nil {
		t.Fatal(err)
	}
	_, err = f.WriteString(jsonLines([]obj{
		c.tool("u", "Bash", obj{"command": "second"}, activityNowMs-2000),
		c.result("u", "Exit code 1\nerror: second", true, activityNowMs-1000),
	}))
	f.Close()
	if err != nil {
		t.Fatal(err)
	}
	if err := os.Chtimes(path, time.UnixMilli(int64(activityNowMs-dayMs)), time.UnixMilli(int64(activityNowMs-dayMs))); err != nil {
		t.Fatal(err)
	}
	if r := read(); len(r.Failures) != 2 {
		t.Errorf("a longer log with the old time: failures = %+v", r.Failures)
	}
	justNow := time.UnixMilli(int64(activityNowMs - 1000))
	if err := os.Chtimes(path, justNow, justNow); err != nil {
		t.Fatal(err)
	}
	if r := read(); len(r.Failures) != 2 {
		t.Errorf("failures = %+v", r.Failures)
	}
	if e.cache[path].settled {
		t.Error("a log written one second ago counts as settled")
	}
}

// The list holds every failure up to its limit, the newest first, and the report says how many older ones it left out.
func TestFailuresPastTheLimitAreCounted(t *testing.T) {
	sb := newSandbox(t)
	const failed = 260 // more than one page of a busy fortnight, and more than the list once held
	for i := range failed {
		failedDaysAgo(t, sb, i, "part-"+activityUUID(i), 1+float64(i)/1000)
	}
	read := func(limit int) Report {
		t.Helper()
		opts := DefaultOptions()
		opts.HistoryBatch = failed
		if limit > 0 {
			opts.FailureLimit = limit
		}
		report, err := NewEngine().Read(context.Background(), sb.roots, activityNow, newFakeProc(nil, nil, nil), opts)
		if err != nil {
			t.Fatal(err)
		}
		return report
	}
	all := read(0)
	eq(t, "failures", len(all.Failures), failed)
	eq(t, "left out", len(all.Stats.FailuresLeftOut), 0)
	cut := read(failed - 3)
	eq(t, "failures under a limit", len(cut.Failures), failed-3)
	eq(t, "left out under a limit", cut.Stats.FailuresLeftOut[CLIClaude], 3)
	eq(t, "newest first", cut.Failures[0].Title, "part-"+activityUUID(0))
}

// Each CLI has its own limit, so the failures of one never push those of the other out of the list, also when the other
// is turned off in Winch and its rows are not shown.
func TestFailureLimitIsPerCLI(t *testing.T) {
	failedAt := func(cli CLI, name string, at float64) logEntry {
		return logEntry{state: &logState{cli: cli, failures: []failureEvent{{id: name, key: name, cmd: name, at: at}}}, session: name}
	}
	rows, leftOut := groupFailures([]logEntry{
		failedAt(CLICodex, "x3", 30), failedAt(CLICodex, "x2", 20), failedAt(CLICodex, "x1", 10), failedAt(CLIClaude, "c1", 1),
	}, 2, nil)
	var names []string
	for _, r := range rows {
		names = append(names, r.Title)
	}
	eq(t, "rows", strings.Join(names, " "), "x3 x2 c1")
	eq(t, "CLIs with failures left out", len(leftOut), 1)
	eq(t, "left out of Codex", leftOut[CLICodex], 1)
}
