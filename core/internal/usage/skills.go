package usage

import (
	"bytes"
	"net/url"
	"path"
	"regexp"
	"slices"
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
	skillPathPattern   = regexp.MustCompile("[^\\s\"'`=<>|;&(){}]*skills/([A-Za-z0-9_-]+)/SKILL\\.md")
	skillBlockPattern  = regexp.MustCompile(`^<skill>\s*<name>[^<]*</name>\s*<path>([^<]+)/SKILL\.md</path>`)
)

// noteSkillAt notes a use of the skill in the folder dir, by the folder's name and, for an absolute path, by the folder.
func (rec *fileRecord) noteSkillAt(dir, day string) {
	name := hashes.Bare(path.Base(dir))
	if name == "" || name == "." || name == "/" {
		return
	}
	note(rec.Skill, name, day)
	if path.IsAbs(dir) {
		note(rec.SkillAt, path.Clean(dir), day)
	}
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
		command, dir := codexCommand(arguments)
		rec.noteSkillReads(command, dir, day)
	case recordType == "response_item" && kind == "custom_tool_call":
		if tool, _ := payload.StringMember("name"); tool != "apply_patch" {
			input, _ := payload.StringMember("input")
			rec.noteSkillReads(input, "", day)
		}
	case recordType == "event_msg" && kind == "item_completed":
		item, _ := payload.Member("item")
		if t, _ := item.StringMember("type"); t != "CommandExecution" {
			return
		}
		cwd, _ := item.StringMember("cwd")
		if u, err := url.Parse(cwd); err == nil && u.Scheme == "file" {
			cwd = u.Path
		}
		parsed, there := item.Member("parsed_cmd")
		parts, isList := parsed.ArrayValue()
		if !there || !isList {
			value, _ := item.Member("command")
			command := commandText(value)
			if changesFolder.MatchString(command) {
				cwd = ""
			}
			rec.noteSkillReads(command, cwd, day)
			return
		}
		for _, part := range parts {
			file, _ := part.StringMember("path")
			if t, _ := part.StringMember("type"); t == "read" && skillPathPattern.FindString(file) == file && file != "" {
				rec.noteSkillAt(inFolder(cwd, path.Dir(file)), day)
			}
		}
	}
}

// codexCommand is the shell command of a tool call's arguments and the folder it runs in, or the arguments as they are
// when they hold no command.
func codexCommand(arguments string) (command, dir string) {
	doc, err := ojson.ParseString(arguments)
	if err != nil {
		return arguments, ""
	}
	for _, key := range []string{"cmd", "command"} {
		if value, ok := doc.Root().Member(key); ok {
			command = commandText(value)
			if !changesFolder.MatchString(command) { // else a relative path is not in workdir
				dir, _ = doc.Root().StringMember("workdir")
			}
			return command, dir
		}
	}
	return arguments, ""
}

// commandText is a command given as one text or as a list of arguments.
func commandText(value ojson.Value) string {
	if text, ok := value.StringValue(); ok {
		return text
	}
	items, _ := value.ArrayValue()
	words := make([]string, 0, len(items))
	for _, item := range items {
		word, _ := item.StringValue()
		words = append(words, word)
	}
	if len(words) == 3 && strings.HasPrefix(words[1], "-") && strings.HasSuffix(words[1], "c") { // bash -lc <script>
		return words[2]
	}
	return strings.Join(words, " ")
}

func inFolder(folder, file string) string {
	if path.IsAbs(file) || !path.IsAbs(folder) {
		return file
	}
	return path.Join(folder, file)
}

var (
	commandBreaks = regexp.MustCompile(`[;|&\n]+`)
	// commandLeads stand in front of a program.
	commandLeads  = regexp.MustCompile(`^(?:\s|[({!]|(?:do|then|else|sudo|command|exec|env|time)\s|[A-Za-z_][A-Za-z0-9_]*=\S*\s)+`)
	changesFolder = regexp.MustCompile(`\b(?:cd|pushd)\s`)
	editsInPlace  = regexp.MustCompile(`\s(?:-[A-Za-z]*i\b|--in-place)`)
)

// notReaders are programs that do something to a skill file or about it, but do not give its text to the model.
var notReaders = strings.Fields("[ [[ chmod chown cmp cp diff du echo file find git grep ln ls md5 md5sum mkdir mv printf rg rm rmdir sha256sum shasum stat tee test touch trash unlink wc")

// noteSkillReads notes the SKILL.md files a command reads. A program that is not known counts as a reader: a use too many
// hides an unused skill, one too few calls a used skill unused.
func (rec *fileRecord) noteSkillReads(command, dir, day string) {
	if strings.Contains(command, "*** Begin Patch") {
		return
	}
	for _, part := range commandBreaks.Split(command, -1) {
		places := skillPathPattern.FindAllStringIndex(part, -1)
		if places == nil {
			continue
		}
		words := strings.Fields(part[len(commandLeads.FindString(part)):])
		if len(words) > 0 {
			program := path.Base(words[0])
			if slices.Contains(notReaders, program) || (program == "sed" || program == "perl") && editsInPlace.MatchString(part) {
				continue
			}
		}
		for _, at := range places {
			if strings.HasSuffix(strings.TrimRight(part[:at[0]], " \"'"), ">") {
				continue // written, not read
			}
			rec.noteSkillAt(inFolder(dir, path.Dir(part[at[0]:at[1]])), day)
		}
	}
}
