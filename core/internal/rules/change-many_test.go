package rules

import (
	"bytes"
	"context"
	"os"
	"strings"
	"testing"

	"winch.spacevibe.dev/core/internal/mutate"
)

// BL-RULES-7: rules.changeMany moves or removes the picked rules of several files as one entry, one Undo.

const (
	manyGlobal  = "{\n  \"permissions\": {\n    \"allow\": [\"Read\", \"Bash(npm run:*)\"],\n    \"ask\": [\"Read\"]\n  }\n}\n"
	manyProject = "{\"permissions\":{\"allow\":[\"Bash\",\"Edit\"]}}"
)

func manyHome(t *testing.T) (sandbox, *Service, string) {
	sb := newSandbox(t)
	proj := sb.project("proj")
	sb.write(".claude/settings.json", manyGlobal)
	sb.write("proj/.claude/settings.local.json", manyProject)
	return sb, newService(t, sb), proj
}

func verdict(v Verdict) *Verdict { return &v }

func TestChangeManyAcrossFilesThenUndo(t *testing.T) {
	sb, s, proj := manyHome(t)
	files := []FileMoves{
		{Scope: KindGlobal, Rules: []RuleMove{{"Read", Allow}}},
		{Scope: KindLocal, Dir: dirPtr(proj), Rules: []RuleMove{{"Bash", Allow}, {"Edit", Allow}, {"Edit", Allow}}},
	}
	local := sb.path("proj/.claude/settings.local.json")
	for _, c := range []struct {
		to    *Verdict
		label string
		ask   int
	}{{verdict(Ask), "Changed 3 rules to ask in 2 files", 2}, {nil, "Removed 3 rules in 2 files", 0}} {
		res, err := s.ChangeMany(context.Background(), ChangeManyParams{To: c.to, Files: files})
		if err != nil {
			t.Fatal(err)
		}
		if res.Entry.Label != c.label || res.Entry.Count != 2 {
			t.Fatalf("entry %+v", res.Entry)
		}
		if allow, _ := permissionList(t, sb.settings(), Allow); len(allow) != 1 || allow[0] != "Bash(npm run:*)" {
			t.Fatalf("global allow left %v", allow)
		}
		// Read stood under ask too: it is there once.
		if ask, _ := permissionList(t, sb.settings(), Ask); len(ask) != 1 {
			t.Fatalf("global ask %v", ask)
		}
		if ask, _ := permissionList(t, local, Ask); len(ask) != c.ask {
			t.Fatalf("local ask %v", ask)
		}
		if _, err := mutate.Undo(sb.r, res.Entry.ID); err != nil {
			t.Fatal(err)
		}
		if string(sb.bytes(sb.settings())) != manyGlobal || string(sb.bytes(local)) != manyProject {
			t.Fatal("Undo did not restore both files byte for byte")
		}
	}
}

func TestChangeManyIsAllOrNothing(t *testing.T) {
	sb, s, proj := manyHome(t)
	global := FileMoves{Scope: KindGlobal, Rules: []RuleMove{{"Read", Allow}}}
	for _, c := range []struct {
		name   string
		params ChangeManyParams
		status int
		says   string
	}{
		{"no file", ChangeManyParams{To: verdict(Ask)}, 400, noRulesPickedMessage},
		{"no rule", ChangeManyParams{Files: []FileMoves{{Scope: KindGlobal}}}, 400, noRulesPickedMessage},
		{"that verdict already", ChangeManyParams{To: verdict(Allow), Files: []FileMoves{global}}, 400, alreadyThatVerdictText},
		{"bad verdict", ChangeManyParams{To: verdict("maybe"), Files: []FileMoves{global}}, 400, "The to verdict must be allow, ask or deny."},
		// The first file is written by then, and has to be put back.
		{"a rule of the second is gone", ChangeManyParams{To: verdict(Ask), Files: []FileMoves{global, {Scope: KindLocal, Dir: dirPtr(proj), Rules: []RuleMove{{"Read", Allow}}}}}, 409, "In proj (local): Read: " + ruleChangedMessage},
		{"the second is not known", ChangeManyParams{Files: []FileMoves{global, {Scope: KindProject, Dir: dirPtr(sb.path("nowhere")), Rules: []RuleMove{{"Read", Allow}}}}}, 404, "In nowhere (project): " + unknownProjectMessage},
	} {
		_, err := s.ChangeMany(context.Background(), c.params)
		if msg := wantErr(t, err, c.status); msg != c.says {
			t.Errorf("%s: %q", c.name, msg)
		}
		if string(sb.bytes(sb.settings())) != manyGlobal {
			t.Fatalf("%s: the first file is not as it was", c.name)
		}
	}
	if len(historyOf(t, sb.r)) != 0 {
		t.Fatal("a refusal left a journal entry")
	}

	// A file that is no JSON is named by its short name, never by its path.
	sb.write("proj/.claude/settings.local.json", "{")
	_, err := s.ChangeMany(context.Background(), ChangeManyParams{Files: []FileMoves{global, {Scope: KindLocal, Dir: dirPtr(proj), Rules: []RuleMove{{"Bash", Allow}}}}})
	if msg := wantErr(t, err, 409); strings.Contains(msg, sb.root) || !strings.Contains(msg, "not valid JSON") {
		t.Fatal(msg)
	}
	if !bytes.Equal(sb.bytes(sb.settings()), []byte(manyGlobal)) {
		t.Fatal("the first file is not as it was")
	}
}

// One of the files changed since: Undo refuses, and leaves the other one as it is too.
func TestUndoOfChangeManyRefusesWhole(t *testing.T) {
	sb, s, proj := manyHome(t)
	res, err := s.ChangeMany(context.Background(), ChangeManyParams{Files: []FileMoves{
		{Scope: KindGlobal, Rules: []RuleMove{{"Read", Allow}}},
		{Scope: KindLocal, Dir: dirPtr(proj), Rules: []RuleMove{{"Bash", Allow}}},
	}})
	if err != nil {
		t.Fatal(err)
	}
	after := sb.bytes(sb.path("proj/.claude/settings.local.json"))
	if err := os.WriteFile(sb.settings(), []byte(`{"permissions":{"allow":["Glob"]}}`), 0o600); err != nil {
		t.Fatal(err)
	}
	_, err = mutate.Undo(sb.r, res.Entry.ID)
	wantErr(t, err, 409)
	if !bytes.Equal(sb.bytes(sb.path("proj/.claude/settings.local.json")), after) {
		t.Fatal("a refused Undo put one file back")
	}
}

// Two scopes that are one file: it is edited once, and counted once.
func TestChangeManyWithTwoScopesOfOneFile(t *testing.T) {
	sb, s, proj := manyHome(t)
	shared := sb.path("proj/.claude/settings.json")
	sb.write("proj/.claude/settings.json", manyGlobal)
	if err := os.Remove(sb.settings()); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(shared, sb.settings()); err != nil {
		t.Fatal(err)
	}
	res, err := s.ChangeMany(context.Background(), ChangeManyParams{Files: []FileMoves{
		{Scope: KindGlobal, Rules: []RuleMove{{"Read", Allow}}},
		{Scope: KindProject, Dir: dirPtr(proj), Rules: []RuleMove{{"Read", Allow}}},
	}})
	if err != nil || res.Entry.Label != "Removed 1 rule (global)" || res.Entry.Count != 1 {
		t.Fatalf("%+v %v", res, err)
	}
	if _, err := mutate.Undo(sb.r, res.Entry.ID); err != nil || string(sb.bytes(shared)) != manyGlobal {
		t.Fatalf("not undone: %v", err)
	}
}
