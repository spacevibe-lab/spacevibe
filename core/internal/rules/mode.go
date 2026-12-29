package rules

import "winch.spacevibe.dev/core/internal/ojson"

// PermissionMode is what one settings file says about the permission mode a session starts in. It never says which mode
// a session gets: the other files, managed settings and a command-line flag count too.
type PermissionMode struct {
	// Default is permissions.defaultMode: one of modes, ModeUnknown for any other value (never quoted, S-R3), null when
	// the file does not set it.
	Default *string `json:"default"`
	// BypassOff and AutoOff are true when the file keeps sessions out of bypassPermissions or of auto mode.
	BypassOff bool `json:"bypassOff"`
	AutoOff   bool `json:"autoOff"`
}

// ModeUnknown stands for a defaultMode that is not one of modes.
const ModeUnknown = "unknown"

// modes are the values Claude Code documents (https://code.claude.com/docs/en/settings-reference, 2026-12-28);
// "manual" is its alias for "default".
var modes = map[string]string{
	"default": "default", "manual": "default", "acceptEdits": "acceptEdits", "plan": "plan", "auto": "auto",
	"dontAsk": "dontAsk", "bypassPermissions": "bypassPermissions",
}

// modeOf reads the mode keys of a parsed settings file. disableAutoMode counts at the top level and under permissions.
func modeOf(root, permissions ojson.Value, present bool) PermissionMode {
	out := PermissionMode{AutoOff: isDisable(root, "disableAutoMode")}
	if !present {
		return out
	}
	out.AutoOff = out.AutoOff || isDisable(permissions, "disableAutoMode")
	out.BypassOff = isDisable(permissions, "disableBypassPermissionsMode")
	if value, has := permissions.Member("defaultMode"); has && value.Kind() != ojson.KindNull {
		mode := ModeUnknown
		if text, ok := value.StringValue(); ok && modes[text] != "" {
			mode = modes[text]
		}
		out.Default = &mode
	}
	return out
}

func isDisable(object ojson.Value, key string) bool {
	value, has := object.Member(key)
	if !has {
		return false
	}
	text, ok := value.StringValue()
	return ok && text == "disable"
}
