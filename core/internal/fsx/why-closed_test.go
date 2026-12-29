package fsx

import (
	"io/fs"
	"syscall"
	"testing"
)

func TestDenialTellsTheMacPrivacyBlockFromPermissions(t *testing.T) {
	for _, c := range []struct {
		err  error
		goos string
		want string
	}{
		{&fs.PathError{Op: "open", Path: "/x", Err: syscall.EPERM}, "darwin", " (blocked by macOS)"},
		{&fs.PathError{Op: "open", Path: "/x", Err: syscall.EACCES}, "darwin", " (permission denied)"},
		{&fs.PathError{Op: "open", Path: "/x", Err: syscall.EPERM}, "linux", " (permission denied)"},
		{&fs.PathError{Op: "open", Path: "/x", Err: syscall.EIO}, "darwin", ""},
		{nil, "darwin", ""},
	} {
		if got := denial(t.TempDir(), c.err, c.goos); got != c.want {
			t.Errorf("denial(%v, %s) = %q, want %q", c.err, c.goos, got, c.want)
		}
	}
}
