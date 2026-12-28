package rules

import "testing"

// Claude Code checks files against Edit and Read rules only, so a path in a rule for another file tool does nothing.
func TestUseInstead(t *testing.T) {
	for text, want := range map[string]string{
		"Write(docs/**)": "Edit(docs/**)", "Write(**)": "Edit(**)", "NotebookEdit(*.ipynb)": "Edit(*.ipynb)", "MultiEdit(src/**)": "Edit(src/**)",
		"Grep(docs/**)": "Read(docs/**)", "Glob(~/x/**)": "Read(~/x/**)",
		"Write(file_path:secrets/**)": "Edit(secrets/**)", "Grep(path: docs/**)": "Read(docs/**)",
		"Edit(file_path:secrets/**)": "Edit(secrets/**)", "Read(file_path : x)": "Read(x)",
		"Write": "", "Write(*)": "", "Grep()": "", "Edit(docs/**)": "", "Read(docs/**)": "", "Bash(ls)": "", "mcp__x__Write": "", "nope!": "",
		"Grep(output_mode:content)": "", "NotebookEdit(edit_mode : delete)": "",
	} {
		for _, v := range Verdicts {
			if got := rl(v, text).UseInstead; got != want {
				t.Errorf("%s %q: use %q, want %q", v, text, got, want)
			}
		}
	}
}

// Such a rule says nothing about the capability: it must not turn an allow into Mixed.
func TestGridLeavesOutRulesWithoutEffect(t *testing.T) {
	for _, c := range CapabilityGrid([]Rule{rl(Allow, "Edit"), rl(Deny, "Write(secrets/**)")}) {
		if c.Capability == Edit && (c.State != StateAllow || len(c.Rules) != 1) {
			t.Errorf("Edit files = %s from %d rules", c.State, len(c.Rules))
		}
	}
}

func TestUseInsteadIsMasked(t *testing.T) {
	raw := rl(Deny, "Write(x/ghp_"+"abcdefghijklmnopqrstuvwxyz0123456789)")
	if shown := raw.masked(); shown.Rule == raw.Rule || shown.UseInstead != "Edit"+shown.Rule[len("Write"):] {
		t.Errorf("rule %q, use %q", shown.Rule, shown.UseInstead)
	}
}
