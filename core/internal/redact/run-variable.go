package redact

import (
	"regexp"
	"strings"
)

// A masked value also hides what runs when another part of the command runs the variable it was given to, as in
// TOKEN='evil now'; eval "$TOKEN". This finds the variables whose value a command may run.

var (
	reference = regexp.MustCompile(`\$\{?([A-Za-z_]\w*)`)
	// assigned is the variable a value is given to: right before the value, or before the quotes the value stands in.
	assigned = regexp.MustCompile(`(?:(?:^|\W)([A-Za-z_]\w*)=(?:["'][^"']*)?|\b(?:setenv|set\s+-\w+)\s+([A-Za-z_]\w*)\s+["']?)$`)
	// runsText is a command that runs text put together from its arguments or its input, so any variable in it may run: eval, a
	// pipe into a shell, a here-string of one.
	runsText = regexp.MustCompile(`(?:^|[\s;|&("'` + "`" + `])eval\s` +
		`|\|&?\s*(?:(?:\w+=\S*|sudo|env|exec|command|nohup|xargs|-\S*)\s+)*["']?(?:\$\{?SHELL\b|(?:[^\s"';|&]*/)?` + shell + `(?:["'\s;|&)]|$))` +
		`|(?:^|[\s/;|&("'])` + shell + `\s[^\n;|&]*<<<`)
	// startsNext is a word that the program to run follows. Options and numbers may stand between: timeout 5, sudo -n.
	startsNext = regexp.MustCompile(`^(?:!|\{|source|exec|command|builtin|nohup|time|timeout|nice|sudo|(?:\S*/)?env|xargs|if|elif|then|else|while|until|do)$`)
	between    = regexp.MustCompile(`^(?:-\S*|\d*\.?\d+[smhd]?|\d*[<>]\S+|&>\S+)$`)
	script     = regexp.MustCompile(`^-[a-z]*c$`)
	// shellBefore is a shell, or su, in the same command as its -c. Other programs take a -c that runs nothing: grep -c.
	shellBefore = regexp.MustCompile(`(?:^|[\s/;|&("'` + "`" + `])(?:` + shell + `|su)(?:\s[^;|&\n]*)?$`)
	// inTest is an open [ or [[, where ! and && only join what is compared. A substitution in one runs.
	inTest  = regexp.MustCompile(`(?:^|[;&|(\n]|\b(?:if|elif|while|until)\s)\s*(?:\[\s[^;&|\n\](` + "`" + `]*|\[\[\s[^;\n\](` + "`" + `]*)$`)
	caseArm = regexp.MustCompile(`(?:\sin|;;)\s+[^\s()]*\)\s*$`)
	// plainQuotes is a value in quotes without anything to run, whose spaces would look like the end of the word.
	redirect    = regexp.MustCompile(`([<>])[ \t]+`)
	plainQuotes = regexp.MustCompile("(\\b[A-Za-z_]\\w*=)(?:\"[^\"$`\\\\]*\"|'[^'$`]*')")
)

const (
	shell     = `(?:ba|z|da|k|fi)?sh`
	operators = ";|&(`\n"
	// maxWord is how far back a word is read. A longer one is no program's name, and without a limit $a$a$a… would be
	// read from its start at every variable.
	maxWord = 256
	// maxName is how much of the text before a value is searched for the name of its variable.
	maxName = 128
)

// assignedTo is the variable that the value at this place is given to, or "".
func assignedTo(text string, at int) string {
	if m := assigned.FindStringSubmatch(text[max(0, at-maxName):at]); m != nil {
		return m[1] + m[2]
	}
	return ""
}

// runVariables are the variables a command may run the value of. It reads the masked text, where a masked value is one word.
func runVariables(text string) map[string]bool {
	out := map[string]bool{}
	text = strings.ReplaceAll(text, "\\\n", " ") // the command goes on
	all := runsText.MatchString(text)
	text = redirect.ReplaceAllString(plainQuotes.ReplaceAllString(text, "${1}x"), "$1")
	for _, at := range reference.FindAllStringSubmatchIndex(text, -1) {
		if name := text[at[2]:at[3]]; !out[name] && (all || startsCommand(text[:at[0]])) {
			out[name] = true
		}
	}
	return out
}

// startsCommand says whether a word that goes on behind this text is a program to run. It reads through quotes, because the
// text in them may be a script: sh -c 'cd x; $TOKEN'.
func startsCommand(before string) bool {
	word, before, ok := lastWord(before)
	if !ok || strings.ContainsAny(word, "=)") || strings.Contains(tail(before), "[ ") && inTest.MatchString(tail(before)) {
		return false
	}
	skipped := false // an option or a number was passed, which only a word that starts the next one can take
	for {
		before = strings.TrimRight(before, " \t\r\"'\\")
		if before == "" || strings.IndexByte(operators, before[len(before)-1]) >= 0 {
			return !skipped
		}
		if before[len(before)-1] == ')' && caseArm.MatchString(tail(before)) {
			return true
		}
		if word, before, ok = lastWord(before); !ok {
			return false
		}
		word = strings.TrimLeft(word, `"'\`)
		switch {
		case word == ".": // the shell's source, or a folder: find . -name
			before = strings.TrimRight(before, " \t\r\"'")
			return before == "" || strings.IndexByte(operators, before[len(before)-1]) >= 0
		case startsNext.MatchString(word):
			return true
		case script.MatchString(word) && shellBefore.MatchString(tail(before)):
			return true
		case assignment.MatchString(word):
		case between.MatchString(word):
			skipped = skipped || !strings.ContainsAny(word, "<>")
		default:
			return false
		}
	}
}

func tail(text string) string { return text[max(0, len(text)-maxWord):] }

// lastWord splits the text before its last word, which is empty behind a space or an operator.
func lastWord(text string) (word, before string, ok bool) {
	from := max(0, len(text)-maxWord)
	at := strings.LastIndexAny(text[from:], " \t\r"+operators)
	if at < 0 && from > 0 {
		return "", "", false
	}
	return text[from+at+1:], text[:from+at+1], true
}
