package rules

import (
	"context"
	"encoding/json"
	"strings"
	"testing"
)

func TestSnapshotTellsThePermissionModeOfItsFile(t *testing.T) {
	cases := []struct{ name, file, want string }{
		{"no file", "", `{"default":null,"bypassOff":false,"autoOff":false}`},
		{"not set", `{"permissions":{"allow":["Read"]}}`, `{"default":null,"bypassOff":false,"autoOff":false}`},
		{"null", `{"permissions":{"defaultMode":null}}`, `{"default":null,"bypassOff":false,"autoOff":false}`},
		{"bypass", `{"permissions":{"defaultMode":"bypassPermissions"}}`, `{"default":"bypassPermissions","bypassOff":false,"autoOff":false}`},
		{"bypass kept out", `{"permissions":{"defaultMode":"bypassPermissions","disableBypassPermissionsMode":"disable"}}`, `{"default":"bypassPermissions","bypassOff":true,"autoOff":false}`},
		{"auto off at the top", `{"disableAutoMode":"disable"}`, `{"default":null,"bypassOff":false,"autoOff":true}`},
		{"auto off in permissions", `{"permissions":{"defaultMode":"auto","disableAutoMode":"disable"}}`, `{"default":"auto","bypassOff":false,"autoOff":true}`},
		{"only the word disable counts", `{"disableAutoMode":true,"permissions":{"disableBypassPermissionsMode":"no"}}`, `{"default":null,"bypassOff":false,"autoOff":false}`},
		{"alias", `{"permissions":{"defaultMode":"manual"}}`, `{"default":"default","bypassOff":false,"autoOff":false}`},
		{"unknown text", `{"permissions":{"defaultMode":"` + canary + `"}}`, `{"default":"unknown","bypassOff":false,"autoOff":false}`},
		{"not a text", `{"permissions":{"defaultMode":7}}`, `{"default":"unknown","bypassOff":false,"autoOff":false}`},
		{"at the wrong level", `{"defaultMode":"bypassPermissions"}`, `{"default":null,"bypassOff":false,"autoOff":false}`},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			home := newHome(t)
			if c.file != "" {
				home.write(".claude/settings.json", c.file)
			}
			service := NewService(home.roots())
			service.Discover = func(context.Context) ([]string, error) { return nil, nil }
			snap, err := service.Snapshot(context.Background(), SnapshotParams{Scope: KindGlobal})
			if err != nil {
				t.Fatal(err)
			}
			got, _ := json.Marshal(snap.Mode)
			if string(got) != c.want {
				t.Errorf("mode %s, want %s", got, c.want)
			}
			if all, _ := json.Marshal(snap); strings.Contains(string(all), canary) {
				t.Error("the snapshot quotes the unknown mode")
			}
		})
	}
}

func TestSnapshotTellsTheModeOfAProjectAndNotTheGlobalOne(t *testing.T) {
	home := newHome(t)
	home.write(".claude/settings.json", `{"permissions":{"defaultMode":"bypassPermissions"}}`)
	home.write("work/api/.claude/settings.json", `{"permissions":{"defaultMode":"plan"}}`)
	dir := home.path("work/api")
	service := NewService(home.roots())
	service.Discover = func(context.Context) ([]string, error) { return []string{dir}, nil }
	for kind, want := range map[ScopeKind]string{KindProject: "plan", KindLocal: ""} {
		snap, err := service.Snapshot(context.Background(), SnapshotParams{Scope: kind, Dir: &dir})
		if err != nil {
			t.Fatal(err)
		}
		if got := orNull(snap.Mode.Default); got != want && !(want == "" && got == nil) {
			t.Errorf("%s: mode %v, want %q", kind, got, want)
		}
	}
}
