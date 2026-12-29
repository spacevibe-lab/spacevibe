// Command-line switches of Chromium that let whoever starts the app read or drive its page, or run a program of theirs as
// its helper. Electron's fuses do not cover them (app/electron-builder.yml), so a packaged app does not start with one.
const CLOSED = ['remote-debugging-port', 'remote-debugging-pipe', 'browser-subprocess-path', 'renderer-cmd-prefix', 'utility-cmd-prefix', 'gpu-launcher']

export function closedSwitch(hasSwitch: (name: string) => boolean): string | null {
  return CLOSED.find(hasSwitch) ?? null
}
