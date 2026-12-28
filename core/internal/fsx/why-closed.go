package fsx

import (
	"errors"
	"io/fs"
	"runtime"
	"syscall"
)

// Denial says in brackets who keeps SpaceVibe out of a file, for the end of a problem sentence: "" when err is no refusal. On
// macOS the privacy protection of Documents, Desktop and the like answers EPERM, where a file's own permissions answer
// EACCES. The two are repaired in different places, and the shell goes by these words (problem-groups.ts).
func Denial(err error) string { return denial(err, runtime.GOOS) }

func denial(err error, goos string) string {
	switch {
	case goos == "darwin" && errors.Is(err, syscall.EPERM):
		return " (blocked by macOS)"
	case errors.Is(err, fs.ErrPermission):
		return " (permission denied)"
	}
	return ""
}

// WhyClosed is Denial for a file or folder that is known not to be readable: it tries to open it again.
func WhyClosed(path string) string {
	f, err := openNonblocking(path)
	if err != nil {
		return Denial(err)
	}
	defer f.Close()
	return ""
}
