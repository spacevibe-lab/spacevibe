package usage

import (
	"bytes"
	"regexp"
	"strings"
	"time"

	"winch.spacevibe.dev/core/internal/hashes"
	"winch.spacevibe.dev/core/internal/ojson"
	"winch.spacevibe.dev/core/internal/textjs"
)

// fileRecord is what one log file yields, and the only thing the cache keeps of it: names, days, hook
// hashes, durations and the folders of skills. Never log text. Skill and Agent map a bare name to the days
// (YYYY-MM-DD) on which it appeared in this file, SkillAt does the same for the folder a skill was loaded from,
// or its bare name for a use whose folder is unknown (skills.go; ScanVersion 6), MCP does the same for MCP tool or server keys (mcp.go; ScanVersion 5). HookDays splits
// the runs and errors of each hook in Hook by day (ScanVersion 3).
type fileRecord struct {
	Skill    map[string][]string   `json:"skill"`
	Agent    map[string][]string   `json:"agent"`
	Hook     map[string]HookTotals `json:"hook"`
	HookDays map[string]HookDays   `json:"hookDays"`
	MCP      map[string][]string   `json:"mcp,omitempty"`
	SkillAt  map[string][]string   `json:"skillAt,omitempty"`
	// awaiting holds, while a rollout is read, the skills of calls that do not say the folder: the record of the finished
	// command may (codexSkills).
	awaiting map[string][]string
}

func newFileRecord() fileRecord {
	return fileRecord{Skill: map[string][]string{}, Agent: map[string][]string{}, Hook: map[string]HookTotals{}, HookDays: map[string]HookDays{}, MCP: map[string][]string{}, SkillAt: map[string][]string{}}
}

// jsSpace is ICU's \s (Unicode White_Space): RE2's \s lacks \v, U+0085 and the Unicode spaces.
const jsSpace = `[\t-\r \x{85}\x{A0}\x{1680}\x{2000}-\x{200A}\x{2028}\x{2029}\x{202F}\x{205F}\x{3000}]`

// The patterns of UsageScanLines.swift. ICU's \w would be Unicode and JavaScript's is ASCII, so the
// classes are spelled out there as here.
var (
	timestampPattern = regexp.MustCompile(`"timestamp":"([0-9]{4}-[0-9]{2}-[0-9]{2})T`)
	subagentPattern  = regexp.MustCompile(`"subagent_type":"([^"]+)"`)
	codexAgentPat    = regexp.MustCompile(`\\?"agent_type\\?":` + jsSpace + `*\\?"([A-Za-z0-9_-]+)`)
	codexCallPattern = regexp.MustCompile(`"type":"(function_call|custom_tool_call)"|"CommandExecution"`)
)

var (
	needleTimestamp  = []byte(`"timestamp":"`)
	needleSubagent   = []byte(`"subagent_type":"`)
	needleAttachment = []byte(`"attachment"`)
	needleHook       = []byte(`"hook`)
	needleAgentType  = []byte("agent_type")
)

// dayOf is the day of the first `"timestamp":"YYYY-MM-DD` in the line, or "" and false.
func dayOf(line []byte) (string, bool) {
	if !bytes.Contains(line, needleTimestamp) {
		return "", false
	}
	return dayInText(textjs.Repair(string(line)))
}

func dayInText(text string) (string, bool) {
	m := timestampPattern.FindStringSubmatch(text)
	if m == nil {
		return "", false
	}
	return m[1], true
}

// isoDay is YYYY-MM-DD of a time in UTC, as toISOString().slice(0, 10).
func isoDay(ms int64) string { return time.UnixMilli(ms).UTC().Format("2006-01-02") }

func note(group map[string][]string, name, day string) {
	days := group[name]
	if !contains(days, day) {
		days = append(days, day)
	}
	group[name] = days
}

func contains(items []string, item string) bool {
	for _, s := range items {
		if s == item {
			return true
		}
	}
	return false
}

func noteAll(re *regexp.Regexp, text string, group map[string][]string, day string, bare bool) {
	for _, m := range re.FindAllStringSubmatch(text, -1) {
		name := m[1]
		if bare {
			name = hashes.Bare(name)
		}
		note(group, name, day)
	}
}

// claudeLine folds one line of a Claude log into rec. The cheap byte checks come first so most lines are
// never turned into a string.
func claudeLine(line []byte, rec *fileRecord, fallbackDay string) {
	claudeMCP(line, rec, fallbackDay)
	claudeSkills(line, rec, fallbackDay)
	hasAgent := bytes.Contains(line, needleSubagent)
	hasHook := bytes.Contains(line, needleAttachment) && bytes.Contains(line, needleHook)
	if !hasAgent && !hasHook {
		return
	}
	text := textjs.Repair(string(line))
	seen, ok := dayInText(text)
	if !ok {
		seen = fallbackDay
	}
	if hasAgent {
		noteAll(subagentPattern, text, rec.Agent, seen, true)
	}
	if hasHook {
		hookRecord(text, rec, seen)
	}
}

// hookRecord counts a `hook_*` attachment. hook_blocking_error nests the command under blockingError; the
// other types carry it at the top level.
func hookRecord(text string, rec *fileRecord, day string) {
	doc, err := ojson.ParseString(text)
	if err != nil {
		return
	}
	attachment, ok := doc.Root().Member("attachment")
	if !ok || attachment.Kind() != ojson.KindObject {
		return
	}
	typeValue, ok := attachment.StringMember("type")
	if !ok || !strings.HasPrefix(typeValue, "hook_") {
		return
	}
	command, ok := attachment.StringMember("command")
	if !ok {
		nested, found := attachment.Member("blockingError")
		if !found {
			return
		}
		if command, ok = nested.StringMember("command"); !ok {
			return
		}
	}
	event, present := attachment.Member("hookEvent")
	hash := hashes.HookHash(jsString(event, present), command)
	h := rec.Hook[hash]
	h.Runs++
	if ms, ok := attachment.FiniteMember("durationMs"); ok {
		h.Ms += ms
		h.Timed++
	}
	days := rec.HookDays[hash]
	if days == nil {
		days = HookDays{}
		rec.HookDays[hash] = days
	}
	onDay := days[day]
	onDay.Runs++
	if code, ok := attachment.FiniteMember("exitCode"); strings.Contains(typeValue, "error") || (ok && code != 0) {
		h.Errors++
		onDay.Errors++
	}
	days[day] = onDay
	if h.Last == nil || day > *h.Last {
		d := day
		h.Last = &d
	}
	rec.Hook[hash] = h
}

// jsString is `${value}` of a JSON value, for the hook identity: "undefined" when the field is missing
// (present false). A number keeps its source text and any array or object reads "[object Object]", as the
// Swift port has it.
func jsString(v ojson.Value, present bool) string {
	if !present {
		return "undefined"
	}
	switch v.Kind() {
	case ojson.KindNull:
		return "null"
	case ojson.KindString:
		s, _ := v.StringValue()
		return s
	case ojson.KindBool:
		if b, _ := v.BoolValue(); b {
			return "true"
		}
		return "false"
	case ojson.KindNumber:
		n, _ := v.NumberText()
		return n
	default:
		return "[object Object]"
	}
}

// codexLine folds one line of a Codex rollout into rec. Agents count only inside tool calls.
func codexLine(line []byte, rec *fileRecord, fallbackDay string) {
	codexMCP(line, rec, fallbackDay)
	codexSkills(line, rec, fallbackDay)
	if !bytes.Contains(line, needleAgentType) {
		return
	}
	text := textjs.Repair(string(line))
	if !codexCallPattern.MatchString(text) {
		return
	}
	seen, ok := dayInText(text)
	if !ok {
		seen = fallbackDay
	}
	noteAll(codexAgentPat, text, rec.Agent, seen, false)
}
