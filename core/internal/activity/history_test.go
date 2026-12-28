package activity

import (
	"context"
	"os"
	"path/filepath"
	"testing"
	"time"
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
