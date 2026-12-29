package fsx

import (
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"runtime"
	"syscall"
)

// Denial says in brackets who keeps SpaceVibe out of path, for the end of a problem sentence: "" when err is no refusal. On
// macOS the privacy protection of Documents, Desktop and the like answers EPERM, where a file's own permissions answer
// EACCES. The two are repaired in different places, and the shell goes by these words (problem-groups.ts). When not path but
// a folder above it is closed, the folder is named, because that is the one to repair.
func Denial(path string, err error) string { return denial(path, err, runtime.GOOS) }

func denial(path string, err error, goos string) string {
	switch {
	case goos == "darwin" && errors.Is(err, syscall.EPERM):
		return " (blocked by macOS)"
	case !errors.Is(err, fs.ErrPermission):
		return ""
	}
	if folder := closedFolder(path); folder != "" {
		return " (permission denied for " + folder + ")"
	}
	return " (permission denied)"
}

// closedFolder is the folder above path that keeps path from being looked up; "" when path itself can be.
func closedFolder(path string) string {
	if _, err := os.Lstat(path); !errors.Is(err, fs.ErrPermission) {
		return ""
	}
	for dir := filepath.Dir(path); dir != filepath.Dir(dir); dir = filepath.Dir(dir) {
		if _, err := os.Lstat(dir); err == nil {
			return dir
		}
	}
	return ""
}

// WhyClosed is Denial for a file or folder that is known not to be readable: it tries to open it again.
func WhyClosed(path string) string {
	f, err := openNonblocking(path)
	if err != nil {
		return Denial(path, err)
	}
	defer f.Close()
	return ""
}
