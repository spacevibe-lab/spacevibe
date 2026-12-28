package redact

import (
	"regexp"
	"strings"
)

// A masked value also hides what runs when another part of the command runs the variable it was given to, as in
// TOKEN='evil now'; eval "$TOKEN". This finds the variables whose value a command may run.

var (
	reference = regexp.MustCompile(`\$\{?([A-Za-z_]\w*)`)
	// assigned is the variable a value is given to, right before that value.
	assigned = regexp.MustCompile(`(?:^|\W)([A-Za-z_]\w*)=["']?$`)
	// runsText is a command that runs text put together from its arguments or its input, so any variable in it may run.
	runsText = regexp.MustCompile(`(?:^|[\s;|&("'` + "`" + `])eval\s|(?:\||<<<).*?\b(?:ba|z|da|k)?sh\b|\b(?:ba|z|da|k)?sh\b[^\n]*<<<`)
	// startsNext is a word that runs the one behind it: sh -c, exec, then.
	startsNext = regexp.MustCompile(`^(?:-[a-z]*c|\.|!|source|exec|command|builtin|nohup|time|sudo|env|xargs|if|elif|then|else|while|until|do)$`)
)

const (
	operators = ";|&()`\n{"
	// maxWord is how far back a word is read. A longer one is no program's name, and without a limit $a$a$a… would be
	// read from its start at every variable.
	maxWord = 256
	// maxName is how much of the text before a value is searched for the name of its variable.
	maxName = 128
)

// assignedTo is the variable that the value at this place is given to, or "".
func assignedTo(text string, at int) string {
	if m := assigned.FindStringSubmatch(text[max(0, at-maxName):at]); m != nil {
		return m[1]
	}
	return ""
}

// runVariables are the variables a command may run the value of. It reads the masked text, where every value is one word.
func runVariables(text string) map[string]bool {
	out := map[string]bool{}
	all := runsText.MatchString(text)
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
	if !ok || strings.Contains(word, "=") {
		return false
	}
	for {
		before = strings.TrimRight(before, " \t\r\"'\\")
		if before == "" || strings.IndexByte(operators, before[len(before)-1]) >= 0 {
			return true
		}
		if word, before, ok = lastWord(before); !ok {
			return false
		}
		if word = strings.TrimLeft(word, `"'\`); startsNext.MatchString(word) {
			return true
		}
		if !assignment.MatchString(word) {
			return false
		}
	}
}

// lastWord splits the text before its last word, which is empty behind a space or an operator.
func lastWord(text string) (word, before string, ok bool) {
	from := max(0, len(text)-maxWord)
	at := strings.LastIndexAny(text[from:], " \t\r"+operators)
	if at < 0 && from > 0 {
		return "", "", false
	}
	return text[from+at+1:], text[:from+at+1], true
}
