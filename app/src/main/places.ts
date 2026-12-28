// Where the person repairs a file the core could not read. Electron-free, so unit tests drive it in plain Node.
import { lstatSync } from 'node:fs'
import { dirname, isAbsolute, normalize } from 'node:path'

// System Settings › Privacy & Security › Files & Folders. macOS 27.3 dropped the address of Full Disk Access, but not this
// one; an address macOS does not know opens Privacy & Security itself.
export const PRIVACY_SETTINGS = 'x-apple.systempreferences:com.apple.preference.security?Privacy_FilesAndFolders'

// The path, or the nearest folder above it that can be seen: a file in a closed folder cannot. Null for anything that is no
// absolute path.
export function nearestThere(path: unknown): string | null {
  if (typeof path !== 'string' || !isAbsolute(path)) return null
  for (let at = normalize(path); ; at = dirname(at)) {
    try {
      lstatSync(at)
      return at
    } catch {
      if (at === dirname(at)) return null
    }
  }
}
