package activity

import (
	"context"
	"io"
	"sort"
	"sync"
	"time"

	"winch.spacevibe.dev/core/internal/logs"
	"winch.spacevibe.dev/core/internal/pricing"
	"winch.spacevibe.dev/core/internal/proc"
	"winch.spacevibe.dev/core/internal/roots"
	"winch.spacevibe.dev/core/internal/textjs"
)

const (
	maxSubagentLogs = 50
	dayMs           = 86_400_000.0
	noCostEstimate  = "The log is too large to read in full, so no estimate."
	noTranscript    = "No transcript found for this session."
	// transcriptUnreadable is the cost note of a Claude session whose transcript exists but could not be read.
	transcriptUnreadable = "The transcript of this session exists but could not be read."
)

type cacheEntry struct {
	reader    logs.LogReader
	state     *logState
	truncated bool
	// mtimeMs and size are those of the log when it was last read; settled says nothing can have been written at that same
	// time since, so the log is not opened again until one of them changes.
	mtimeMs float64
	size    int64
	settled bool
}

// Engine reads session logs incrementally. It keeps the read offset and folded state of every log between calls,
// so a repeated Read reads only the bytes appended since (a compressed rollout is read again only when its file
// changes). Reads never overlap: the mutex stands in for the Swift actor.
type Engine struct {
	mu    sync.Mutex
	cache map[string]*cacheEntry
	masks maskMemo
}

// NewEngine returns an engine with an empty cache.
func NewEngine() *Engine { return &Engine{cache: map[string]*cacheEntry{}} }

// settledMs: a log last written this long before it was read has had every write of that time read.
const settledMs = 2000

// newEntry is the cache entry of a log that was not read yet.
func newEntry(f logFile, maxBytes int64) *cacheEntry {
	entry := &cacheEntry{state: newLogState(f.cli)}
	// A Codex read that starts inside the log must learn whether it starts inside a fork's copy of its parent
	// (logs.CodexForkCopy): a compressed log is decompressed whole anyway, so the lines before the window go through
	// the copy's sorting unfolded; a plain one is probed at its head.
	var onTruncate func(io.ReaderAt, int64, int64)
	var onDropped func([]byte)
	if f.cli == CLICodex {
		onTruncate = func(file io.ReaderAt, size, start int64) {
			entry.state.forkCopy.StartInside(logs.CodexForkCopyCovers(file, size, start))
		}
		onDropped = func(line []byte) { entry.state.forkCopy.Feed(line, func([]byte, bool) {}) }
	}
	if logs.IsCompressed(f.path) {
		entry.reader = logs.NewCompressedLogReader(f.path, logs.CompressedOptions{MaxBytes: maxBytes, OnDropped: onDropped})
	} else {
		entry.reader = logs.NewTailReader(f.path, logs.TailOptions{MaxBytes: maxBytes, AnyLineShape: true, OnTruncate: onTruncate})
	}
	return entry
}

// advance folds what was appended to the log since the last read. A log that cannot be read stays out of the lists but
// keeps its cache entry, as in Swift. It touches nothing but the entry, so several logs can advance at once.
func (entry *cacheEntry) advance(f logFile, nowMs float64) (missing, unreadable bool) {
	if !entry.settled || entry.mtimeMs != f.mtimeMs || entry.size != f.size {
		entry.settled = false
		result, err := entry.reader.Read(
			func(line []byte) { fold(entry.state, line) },
			func() { entry.state = newLogState(f.cli) },
		)
		if err != nil {
			return false, true
		}
		if result.Missing {
			return true, false
		}
		entry.truncated = result.Truncated
		entry.mtimeMs, entry.size, entry.settled = f.mtimeMs, f.size, f.mtimeMs < nowMs-settledMs
	}
	if f.cli == CLICodex {
		// Lines a fork's copy still holds are the log's own once the burst is over; a compressed log never grows.
		codexReleaseHeld(entry.state, nowMs, logs.IsCompressed(f.path))
	}
	return false, false
}

type foldedLog struct {
	file  logFile
	entry *cacheEntry
}

// readContext is what the session builders read from one Read call.
type readContext struct {
	roots        roots.Roots
	nowMs        float64
	opts         Options
	proc         proc.Adapter
	memo         projectMemo
	index        logIndex
	foldedByPath map[string]*cacheEntry
	// unreadable holds the logs that exist but could not be read (not the ones that are gone).
	unreadable map[string]bool
	codexPids  map[int]bool
	masks      *maskMemo
}

// Read builds the report: roots are where the logs live, now is the clock every age is computed against, and
// adapter is the process view (tests pass a fake). It returns ctx.Err() when cancelled; the engine's cache stays
// valid, so the next Read goes on from the folded offsets.
func (e *Engine) Read(ctx context.Context, r roots.Roots, now time.Time, adapter proc.Adapter, opts Options) (Report, error) {
	e.mu.Lock()
	defer e.mu.Unlock()
	if err := ctx.Err(); err != nil {
		return Report{}, err
	}
	e.masks.turn()
	nowMs := float64(now.UnixNano()) / 1e6
	index := listLogs(r)
	memo := projectMemo{}

	// 1. Live processes.
	claudeLive, threads, codexUnknown := liveProcesses(ctx, r, index, adapter)
	codexPids := map[int]bool{}
	for _, t := range threads {
		if t.ThreadID != "" {
			codexPids[t.Pid] = true
		}
	}

	// 2. Which logs to fold: live ones in full, the rest only if recent.
	live := map[string]bool{}
	for _, c := range claudeLive {
		if c.main != nil {
			live[c.main.path] = true
		}
		for _, f := range c.subs[:min(len(c.subs), maxSubagentLogs)] {
			live[f.path] = true
		}
	}
	for _, t := range threads {
		if f, ok := index.codexByID[t.ThreadID]; ok && t.ThreadID != "" {
			live[f.path] = true
		}
	}
	cutoff := nowMs - float64(opts.HistoryDays)*dayMs
	var recent []logFile
	for _, f := range index.files {
		if f.mtimeMs >= cutoff && !live[f.path] {
			recent = append(recent, f)
		}
	}
	sort.SliceStable(recent, func(i, j int) bool { return recent[i].mtimeMs > recent[j].mtimeMs })
	skipped := max(0, len(recent)-opts.MaxHistoryFiles)
	recent = recent[:len(recent)-skipped]
	// The newest history first, a batch of new logs in each read, so the first report does not wait for all of it.
	history := make([]logFile, 0, len(recent))
	batch, pending := opts.HistoryBatch, 0
	for _, f := range recent {
		if _, read := e.cache[f.path]; !read {
			if batch == 0 {
				pending++
				continue
			}
			batch--
		}
		history = append(history, f)
	}
	var targets []logFile
	for _, f := range index.files {
		if live[f.path] {
			targets = append(targets, f)
		}
	}
	targets = append(targets, history...)
	entries := make([]*cacheEntry, len(targets))
	for i, f := range targets {
		if entries[i] = e.cache[f.path]; entries[i] == nil {
			maxBytes := opts.HistoryTailBytes
			if live[f.path] {
				maxBytes = opts.LiveTailBytes
			}
			entries[i] = newEntry(f, maxBytes)
		}
	}
	var folded []foldedLog
	foldedByPath := map[string]*cacheEntry{}
	unreadable := map[string]bool{}
	type outcome struct{ missing, unreadable bool }
	if err := logs.ReadInOrder(ctx, len(targets), func(_ context.Context, i int) outcome {
		missing, failed := entries[i].advance(targets[i], nowMs)
		return outcome{missing, failed}
	}, func(i int, got outcome) error {
		f := targets[i]
		if got.missing {
			delete(e.cache, f.path)
			return nil
		}
		e.cache[f.path] = entries[i]
		if got.unreadable {
			unreadable[f.path] = true
			return nil
		}
		folded = append(folded, foldedLog{f, entries[i]})
		foldedByPath[f.path] = entries[i]
		return nil
	}); err != nil {
		return Report{}, err
	}
	wanted := map[string]bool{}
	for _, f := range targets {
		wanted[f.path] = true
	}
	for path := range e.cache {
		if !wanted[path] {
			delete(e.cache, path)
		}
	}

	// 3. Sessions.
	rc := &readContext{roots: r, nowMs: nowMs, opts: opts, proc: adapter, memo: memo, index: index, foldedByPath: foldedByPath, unreadable: unreadable, codexPids: codexPids, masks: &e.masks}
	sessions := append(claudeSessions(claudeLive, rc), codexSessions(ctx, threads, rc)...)
	sort.SliceStable(sessions, func(i, j int) bool {
		a, b := sessions[i], sessions[j]
		if a.CLI != b.CLI {
			return a.CLI < b.CLI
		}
		return agoKey(a.LastWriteAgoMs) < agoKey(b.LastWriteAgoMs)
	})

	// 4. Cross-session lists.
	sessionByPath := map[string]string{}
	for _, f := range index.files {
		if _, seen := sessionByPath[f.path]; !seen {
			sessionByPath[f.path] = f.session
		}
	}
	listed := make([]logEntry, 0, len(folded))
	truncated := 0
	for _, item := range folded {
		st := item.entry.state
		name, ok := sessionByPath[item.file.path]
		if !ok {
			name = item.file.path
		}
		project, hasProject := projectName(st.cwd, st.worktreeOriginal, memo)
		listed = append(listed, logEntry{state: st, session: string(st.cli) + ":" + name, project: project, hasProject: hasProject})
		if item.entry.truncated {
			truncated++
		}
	}
	if err := ctx.Err(); err != nil {
		return Report{}, err
	}
	limits := make([]Limit, len(limitCodes))
	for i, l := range limitCodes {
		limits[i] = Limit{CLI: l.cli, Code: l.code, Text: l.code.Text()}
	}
	if codexUnknown {
		// ps failed: the Codex rows cannot be listed at all, so say that instead of showing none.
		limits = append(limits, Limit{CLI: CLICodex, Code: ReasonCodexProcessUnknown, Text: ReasonCodexProcessUnknown.Text()})
	}
	failures, leftOut := groupFailures(listed, opts.FailureLimit, &e.masks)
	return Report{
		Sessions: nonNil(sessions), Failures: nonNil(failures), Files: nonNil(groupFiles(listed, opts.FileLimit)),
		Unmeasurable: limits, Stats: Stats{Logs: len(folded), Truncated: truncated, Pending: pending, Skipped: skipped, FailuresLeftOut: leftOut},
	}, nil
}

func nonNil[T any](s []T) []T {
	if s == nil {
		return []T{}
	}
	return s
}

// agoKey sorts a missing "last write" after every number.
func agoKey(v *float64) float64 {
	if v == nil {
		return inf
	}
	return *v
}

// costFor sums the usage of the logs of one session and prices it; a truncated log gives no estimate.
func costFor(entries []*cacheEntry) (*Cost, *string) {
	for _, e := range entries {
		if e.truncated {
			return nil, strPtr(noCostEstimate)
		}
	}
	var merged textjs.OrderedMap[pricing.ModelUsage]
	for _, e := range entries {
		for _, m := range e.state.byPrompt() {
			key := m.Model + "\x00" + string(m.Prompt)
			o, _ := merged.Get(key)
			m.Usage = addUsage(o.Usage, m.Usage)
			merged.Set(key, m)
		}
	}
	estimate := pricing.EstimateCost(merged.Values(), pricing.Models())
	if estimate.HasUSD {
		return &Cost{USD: estimate.USD, Estimated: true}, nil
	}
	return nil, strPtr(estimate.Note)
}
