package identity

import (
	"strings"
	"testing"
)

// The frozen goldens (SV5, B6) hold the environment prefix and the data folder. This
// test pins both: a change to either constant must be a deliberate
// migration that regenerates the fixtures, not a drive-by.
const (
	goldenEnvPrefix = "SPACEVIBE_"
	goldenDataDir   = ".spacevibe"
)

func TestNamesShareOneIdentity(t *testing.T) {
	if Name != strings.ToLower(Name) || Name == "" {
		t.Fatalf("Name %q must be a non-empty lowercase word", Name)
	}
	if EnvPrefix != goldenEnvPrefix {
		t.Fatalf("EnvPrefix %q: the frozen goldens record %q", EnvPrefix, goldenEnvPrefix)
	}
	if DataDir != goldenDataDir {
		t.Fatalf("DataDir %q: the frozen fixtures hold %q", DataDir, goldenDataDir)
	}
	if Version == "" {
		t.Fatal("Version is empty")
	}
}
