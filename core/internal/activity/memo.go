package activity

import (
	"strings"

	"winch.spacevibe.dev/core/internal/redact"
	"winch.spacevibe.dev/core/internal/textjs"
)

// Masking is most of the work of a first read, and a report shows few of the commands and output lines a log holds. So
// the fold keeps these texts as the log has them, and masks are made where a report field is built, once per text.

// maxHeldBytes is the longest text the fold keeps unmasked; a longer one is masked and cut there.
const maxHeldBytes = 16 << 10

// held is a text the fold keeps for a report field. It is a copy: a part of a line would keep the whole line in memory.
func held(text string) string {
	if len(text) > maxHeldBytes {
		return strings.Clone(textjs.Prefix(redact.Command(text), maxHeldBytes))
	}
	return strings.Clone(text)
}

// maskMemo keeps the masked texts of the current report and of the one before it. The zero value is ready; a nil one
// masks each time. Not safe for concurrent use: Engine.Read holds its mutex.
type maskMemo struct{ now, last map[string]string }

// turn starts a report: what the last one did not show is forgotten.
func (m *maskMemo) turn() { m.last, m.now = m.now, map[string]string{} }

// command is redact.Command(text).
func (m *maskMemo) command(text string) string {
	if m == nil {
		return redact.Command(text)
	}
	if shown, ok := m.now[text]; ok {
		return shown
	}
	shown, ok := m.last[text]
	if !ok {
		shown = redact.Command(text)
	}
	if m.now == nil {
		m.now = map[string]string{}
	}
	m.now[text] = shown
	return shown
}
