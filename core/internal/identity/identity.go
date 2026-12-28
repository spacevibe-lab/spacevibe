// Package identity holds the product's names, one constant each (SV12).
package identity

const (
	// Name is the name of the binary. The product is SpaceVibe (SV19); the binary keeps the name from when the
	// product was called Winch, because installed status lines run <data>/bin/winch.
	Name = "winch"
	// EnvPrefix starts every environment variable the core reads. The frozen
	// goldens (SV5) record these variable names.
	EnvPrefix = "SPACEVIBE_"
	// DataDir is the data folder under the home directory. The frozen
	// fixtures hold a `.spacevibe` folder and every path-hashed id depends on it (B6).
	DataDir = ".spacevibe"
)

// Version is set at build time: -ldflags "-X winch.spacevibe.dev/core/internal/identity.Version=1.2.3".
var Version = "dev"
