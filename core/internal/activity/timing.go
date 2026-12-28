package activity

import (
	"bytes"

	"winch.spacevibe.dev/core/internal/textjs"
)

const (
	// A longer wait is a person, a sleeping Mac or a clock that moved, not an agent.
	maxWaitMs = 10 * 60 * 1000
	maxTookMs = 60 * 60 * 1000
)

// ReplyTime is how long one reply took, by the times in its log. 0 is not known.
type ReplyTime struct {
	Model string
	// ID is the id EachUsage reported the usage with. Where that is "", in Codex, At is the time it was reported with.
	ID string
	At float64
	// Wait is the time in ms from the request to the first thing that came back: in Claude Code the first finished block,
	// thinking included, because its log has nothing earlier; in Codex the first token, which it measures itself, and only
	// for the first reply of a turn.
	Wait float64
	// Took is the time in ms from the request to the end of the reply, so it holds the wait.
	Took float64
}

// StartTime is how long an agent took to start a session: in Claude Code from the start of its process to the first
// record, in Codex from the session to its first turn. MS is 0 when it is not known.
type StartTime struct{ At, MS float64 }

// stopwatch takes the times out of the lines of one log, in the order they stand.
type stopwatch struct {
	replies []ReplyTime
	index   map[string]int // Claude Code: replies by model and id
	first   float64        // the first record of the log
	start   StartTime
	asked   float64 // the last thing the model was given: a prompt, a tool result, or in Codex the start of the turn
	// said is the last record the model wrote since asked, and turn the first reply of the turn, -1 before it. Codex only.
	said float64
	turn int
}

func newStopwatch() *stopwatch { return &stopwatch{index: map[string]int{}, turn: -1} }

func within(ms, limit float64) float64 {
	if ms > 0 && ms <= limit {
		return ms
	}
	return 0
}

// claudeLine reads the lines that say when a request was made. Only the top level is looked at: a tool result can hold
// anything.
func (w *stopwatch) claudeLine(line []byte) {
	user := textjs.Contains(line, `"type":"user"`)
	state := w.start.MS == 0 && textjs.Contains(line, `"type":"cost-state"`)
	if !user && !state && w.first != 0 {
		return
	}
	kind, at := kindAndTime(line)
	if w.first == 0 {
		w.first = at
	}
	switch kind {
	case "user":
		if at != 0 {
			w.asked = at
		}
	case "cost-state":
		r, ok := parseLine(line)
		if !ok {
			return
		}
		began, isNumber := r.field("startTime").number()
		if !isNumber {
			text, _ := r.field("startTime").str()
			began, _ = textjs.ParseTimestamp(text)
		}
		// A resumed session has a process that is younger than its log: nothing is known then.
		if w.first != 0 && began > 0 {
			w.start = StartTime{At: w.first, MS: within(w.first-began, maxWaitMs)}
		}
	}
}

// claudeReply is called for each record of a reply: Claude Code writes one as each block ends.
func (w *stopwatch) claudeReply(model, id string, at float64) {
	if id == "" || w.asked == 0 || at == 0 {
		return
	}
	key := model + "\x00" + id
	i, seen := w.index[key]
	if !seen {
		i = len(w.replies)
		w.index[key] = i
		w.replies = append(w.replies, ReplyTime{Model: model, ID: id, At: w.asked, Wait: within(at-w.asked, maxWaitMs)})
	}
	// At holds the request here: a tool can finish, and move asked, while the reply still goes on.
	if r := &w.replies[i]; r.Wait > 0 {
		r.Took = within(at-r.At, maxTookMs)
	}
}

func (w *stopwatch) codexLine(line []byte) {
	c := func(s string) bool { return textjs.Contains(line, s) }
	item := c(`"type":"response_item"`)
	event := c(`"type":"event_msg"`)
	if !item && !event && !(w.first == 0 && c(`"type":"session_meta"`)) {
		return
	}
	switch {
	case item:
		// What the model wrote. The time of a token_count is no end: it is written after the tools have run.
		if c(`"type":"reasoning"`) || c(`"type":"function_call"`) || c(`"type":"custom_tool_call"`) || c(`"role":"assistant"`) {
			if _, at := kindAndTime(line); at != 0 {
				w.said = at
			}
		}
	case event && c(`"type":"task_started"`):
		_, at := kindAndTime(line)
		if w.start.At == 0 && w.first != 0 && at != 0 {
			w.start = StartTime{At: w.first, MS: within(at-w.first, maxWaitMs)}
		}
		w.asked, w.said, w.turn = at, 0, -1
	case event && c(`"type":"task_complete"`):
		if w.turn < 0 {
			return
		}
		if r, ok := parseLine(line); ok {
			if ms, ok := r.field("payload").field("time_to_first_token_ms").number(); ok {
				w.replies[w.turn].Wait = within(ms, maxWaitMs)
			}
		}
		w.turn = -1
	case !event:
		r, ok := parseLine(line)
		if !ok {
			return
		}
		if text, isText := r.field("payload").field("timestamp").str(); isText {
			w.first, _ = textjs.ParseTimestamp(text)
		}
		if w.first == 0 {
			w.first = timestampOf(r)
		}
	}
}

// codexReply is called for each token_count, which closes a request and opens the next. counted is false when it adds no
// usage.
func (w *stopwatch) codexReply(model string, at float64, counted bool) {
	if counted {
		if w.turn < 0 {
			w.turn = len(w.replies)
		}
		r := ReplyTime{Model: model, At: at}
		if w.asked != 0 {
			r.Took = within(w.said-w.asked, maxTookMs)
		}
		w.replies = append(w.replies, r)
	}
	w.asked, w.said = at, 0
}

// kindAndTime is the `type` and the `timestamp` (ms, 0 when there is none) of a line's own object, found without parsing
// the line, because a tool result can be megabytes long.
func kindAndTime(line []byte) (kind string, at float64) {
	depth, key := 0, ""
	for i := 0; i < len(line); i++ {
		switch line[i] {
		case '{', '[':
			depth++
			key = ""
		case '}', ']':
			depth--
		case ',':
			key = ""
		case '"':
			end := stringEnd(line, i+1)
			if end < 0 {
				return kind, at
			}
			if depth == 1 {
				text := line[i+1 : end]
				if key == "" {
					key = string(text[:min(len(text), 16)])
				} else if key == "type" {
					kind = string(text)
				} else if key == "timestamp" {
					at, _ = textjs.ParseTimestamp(string(text))
				}
				if kind != "" && at != 0 {
					return kind, at
				}
			}
			i = end
		}
	}
	return kind, at
}

// stringEnd is the index of the quote that ends the JSON string whose text starts at from, or -1.
func stringEnd(line []byte, from int) int {
	for i := from; ; i++ {
		next := bytes.IndexByte(line[i:], '"')
		if next < 0 {
			return -1
		}
		i += next
		slashes := 0
		for j := i - 1; j >= from && line[j] == '\\'; j-- {
			slashes++
		}
		if slashes%2 == 0 {
			return i
		}
	}
}
