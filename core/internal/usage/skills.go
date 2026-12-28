package usage

import (
	"bytes"
	"cmp"
	"net/url"
	"path"
	"regexp"
	"strings"

	"winch.spacevibe.dev/core/internal/hashes"
	"winch.spacevibe.dev/core/internal/ojson"
)

// Skill use is read from parsed records: what a CLI wrote itself when it loaded a skill, not a text that names one.
// The shapes were checked against logs of Claude Code 2.1.358 and Codex 0.180.0.

// skillFolderLine opens the text Claude Code gives the model with a skill it loaded, however it was asked for: by the
// Skill tool, by a slash command, by a subagent's own list, or in a subagent of its own (context: fork). The rest of the
// line is the skill's folder.
const skillFolderLine = "Base directory for this skill: "

var (
	needleSkillTool   = []byte(`"Skill"`)
	needleCommandName = []byte("<command-name>")
	needleSkillFolder = []byte(skillFolderLine)
	needleSkillMd     = []byte("SKILL.md")

	commandNamePattern = regexp.MustCompile(`<command-name>/?([A-Za-z0-9_:-]+)</command-name>`)
	skillPathPattern   = regexp.MustCompile(`skills/([A-Za-z0-9._-]+)/SKILL\.md`)
	hostPattern        = regexp.MustCompile(`^//|://|:[^/]*@|@[^/]*:`)
	skillBlockPattern  = regexp.MustCompile(`^<skill>\s*<name>[^<]*</name>\s*<path>([^<]+)/SKILL\.md</path>`)
)

// noteSkillAt notes a use of the skill in the folder dir: its name, and in SkillAt the folder, or the bare name when the
// folder is not known, so that a session with both kinds of use is not taken for one that used only the folders it names.
func (rec *fileRecord) noteSkillAt(dir, day string) {
	name := hashes.Bare(path.Base(dir))
	if name == "" || name == "." || name == "/" {
		return
	}
	note(rec.Skill, name, day)
	if path.IsAbs(dir) {
		note(rec.SkillAt, path.Clean(dir), day)
	} else {
		note(rec.SkillAt, name, day)
	}
}

// settleAwaiting notes, at the end of a rollout, the calls whose folder no later record told.
func (rec *fileRecord) settleAwaiting() {
	for _, call := range rec.awaiting {
		for _, name := range call.names {
			rec.noteSkillAt(name, call.day)
		}
	}
	rec.awaiting = nil
}

// claudeSkills notes the skills one record of a Claude log says were loaded or called.
func claudeSkills(line []byte, rec *fileRecord, fallbackDay string) {
	if !bytes.Contains(line, needleSkillTool) && !bytes.Contains(line, needleCommandName) && !bytes.Contains(line, needleSkillFolder) {
		return
	}
	root, day, ok := parsedRecord(line, fallbackDay)
	if !ok {
		return
	}
	message, _ := root.Member("message")
	content, ok := message.Member("content")
	if !ok {
		return
	}
	blocks, _ := content.ArrayValue()
	switch kind, _ := root.StringMember("type"); kind {
	case "assistant":
		for _, block := range blocks {
			if kind, _ := block.StringMember("type"); kind != "tool_use" {
				continue
			}
			if tool, _ := block.StringMember("name"); tool != "Skill" {
				continue
			}
			input, _ := block.Member("input")
			if name, _ := input.StringMember("skill"); name != "" {
				note(rec.Skill, hashes.Bare(strings.TrimPrefix(name, "/")), day)
			}
		}
	case "user":
		meta, _ := root.Member("isMeta")
		isMeta, _ := meta.BoolValue()
		if text, ok := content.StringValue(); ok {
			claudeSkillText(text, isMeta, rec, day)
			return
		}
		// Only what the person or Claude Code wrote: a tool result can quote anything.
		for _, block := range blocks {
			if kind, _ := block.StringMember("type"); kind == "text" {
				text, _ := block.StringMember("text")
				claudeSkillText(text, isMeta, rec, day)
			}
		}
	}
}

func claudeSkillText(text string, isMeta bool, rec *fileRecord, day string) {
	if rest, ok := strings.CutPrefix(text, skillFolderLine); ok && isMeta {
		dir, _, _ := strings.Cut(rest, "\n")
		rec.noteSkillAt(strings.TrimSpace(dir), day)
		return
	}
	// A command starts with its tags; a prompt that quotes them somewhere is no use.
	if strings.HasPrefix(strings.TrimSpace(text), "<command-") {
		if m := commandNamePattern.FindStringSubmatch(text); m != nil {
			note(rec.Skill, hashes.Bare(m[1]), day)
		}
	}
}

// codexSkills notes the skills one record of a rollout says were read: Codex puts a skill the person names with $ into the
// conversation itself, and the model reads any other with a command.
func codexSkills(line []byte, rec *fileRecord, fallbackDay string) {
	if !bytes.Contains(line, needleSkillMd) {
		return
	}
	root, day, ok := parsedRecord(line, fallbackDay)
	if !ok {
		return
	}
	payload, _ := root.Member("payload")
	kind, _ := payload.StringMember("type")
	switch recordType, _ := root.StringMember("type"); {
	case recordType == "response_item" && kind == "message":
		if role, _ := payload.StringMember("role"); role != "user" {
			return
		}
		content, _ := payload.Member("content")
		blocks, _ := content.ArrayValue()
		for _, block := range blocks {
			text, _ := block.StringMember("text")
			if m := skillBlockPattern.FindStringSubmatch(text); m != nil {
				rec.noteSkillAt(m[1], day)
			}
		}
	case recordType == "response_item" && kind == "function_call":
		arguments, _ := payload.StringMember("arguments")
		names := skillsNamed(arguments)
		for _, name := range names {
			note(rec.Skill, name, day)
		}
		if id, _ := payload.StringMember("call_id"); id != "" && len(names) > 0 {
			if rec.awaiting == nil {
				rec.awaiting = map[string]awaitedCall{}
			}
			rec.awaiting[id] = awaitedCall{names, day}
			return
		}
		for _, name := range names {
			rec.noteSkillAt(name, day)
		}
	case recordType == "response_item" && kind == "custom_tool_call":
		if tool, _ := payload.StringMember("name"); tool != "apply_patch" {
			input, _ := payload.StringMember("input")
			for _, name := range skillsNamed(input) {
				rec.noteSkillAt(name, day)
			}
		}
	case recordType == "event_msg" && kind == "item_completed":
		item, _ := payload.Member("item")
		if t, _ := item.StringMember("type"); t == "CommandExecution" {
			rec.noteFinishedCommand(item, day)
		}
	}
}

// awaitedCall is a call that names skills and does not say their folders: the record of the finished command may.
type awaitedCall struct {
	names []string
	day   string
}

// noteFinishedCommand notes the skills a finished command names. Codex says which files it read, and those tell the folder.
func (rec *fileRecord) noteFinishedCommand(item ojson.Value, day string) {
	cwd, _ := item.StringMember("cwd")
	if u, err := url.Parse(cwd); err == nil && u.Scheme == "file" {
		cwd = u.Path
	}
	command, _ := item.Member("command")
	words, _ := command.ArrayValue()
	var text strings.Builder
	for _, word := range append(words, command) {
		part, _ := word.StringValue()
		text.WriteString(part + "\n")
	}
	named := skillsNamed(text.String())
	reads := map[string]int{} // of the files the command names itself
	parsed, _ := item.Member("parsed_cmd")
	parts, _ := parsed.ArrayValue()
	for _, part := range parts {
		kind, _ := part.StringMember("type")
		file, _ := part.StringMember("path")
		if kind != "read" || path.Base(file) != "SKILL.md" {
			continue
		}
		whole := inFolder(cwd, file)
		dir := path.Dir(cmp.Or(whole, file))
		if !strings.HasSuffix(path.Dir(dir), "skills") {
			continue
		}
		if whole == "" {
			dir = path.Base(dir)
		} else if strings.Contains(text.String(), file) {
			reads[path.Base(dir)]++
		}
		rec.noteSkillAt(dir, day)
	}
	id, _ := item.StringMember("id")
	if call, ok := rec.awaiting[id]; ok {
		if len(call.names) > len(named) {
			named = call.names
		}
		delete(rec.awaiting, id)
	}
	// Codex names one file for "head a b" and leaves some programs out, so a skill named more often than read may have been
	// read in a folder it does not tell.
	for _, name := range named {
		if reads[name]--; reads[name] < 0 {
			rec.noteSkillAt(name, day)
		}
	}
}

// skillsNamed lists the skills whose SKILL.md a call names. Every one counts as used, also where the command moves, edits or
// searches the file: telling a read from the rest by the shell text fails too often, and a use too many only hides an unused
// skill, while one too few calls a used skill unused.
func skillsNamed(text string) []string {
	var names []string
	for _, m := range skillPathPattern.FindAllStringSubmatch(text, -1) {
		names = append(names, m[1])
	}
	return names
}

// inFolder is file as an absolute path, or "" when that cannot be told: the shell replaces a leading ~ or a $VARIABLE, and
// a URL or a file on another host is not in a folder here and can hold a password.
func inFolder(folder, file string) string {
	switch {
	case strings.HasPrefix(file, "~") || strings.Contains(file, "$") || hostPattern.MatchString(file):
		return ""
	case path.IsAbs(file):
		return file
	case !path.IsAbs(folder):
		return ""
	}
	return path.Join(folder, file)
}
