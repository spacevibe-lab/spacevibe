//go:build unix

package fsx

import (
	"os"
	"path/filepath"
	"testing"
)

func TestWhyClosedNamesTheFolderToRepair(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("root reads every file")
	}
	root := t.TempDir()
	folder := filepath.Join(root, "closed")
	file := filepath.Join(folder, "sub", "file")
	if err := os.MkdirAll(filepath.Dir(file), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(file, nil, 0o000); err != nil {
		t.Fatal(err)
	}
	if got := WhyClosed(file); got != " (permission denied)" {
		t.Errorf("a closed file: %q", got)
	}
	if err := os.Chmod(folder, 0o000); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.Chmod(folder, 0o755) })
	if got, want := WhyClosed(file), " (permission denied for "+folder+")"; got != want {
		t.Errorf("a file in a closed folder: %q, want %q", got, want)
	}
}
