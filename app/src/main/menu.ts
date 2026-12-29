// The menu bar: Electron's standard menus, with an Edit menu whose Undo also undoes what SpaceVibe wrote and names it, and
// which has Find. Both only send the command to the page. The update items come from updater.ts and sit where each system
// looks for them: under About in the app menu on macOS, in Help elsewhere.
import type { MenuItemConstructorOptions } from 'electron'
import type { MenuCommand, UndoTarget } from '../shared/menu'

const LABEL_MAX = 60 // a journal label can hold a whole command

// A single & in a menu label marks the letter after it instead of showing.
function undoLabel(target: UndoTarget): string {
  if (target?.kind !== 'change') return 'Undo'
  const letters = [...target.label.replace(/\s+/g, ' ')]
  const label = letters.length > LABEL_MAX ? `${letters.slice(0, LABEL_MAX - 1).join('')}…` : letters.join('')
  return `Undo: ${label}`.replaceAll('&', '&&')
}

export function menuTemplate(
  undo: UndoTarget,
  send: (command: MenuCommand) => void,
  updates: MenuItemConstructorOptions[],
  platform = process.platform,
): MenuItemConstructorOptions[] {
  const isMac = platform === 'darwin'
  return [
    ...(isMac
      ? [
          {
            role: 'appMenu' as const,
            submenu: [
              { role: 'about' as const },
              ...updates,
              { type: 'separator' as const },
              { role: 'services' as const },
              { type: 'separator' as const },
              { role: 'hide' as const },
              { role: 'hideOthers' as const },
              { role: 'unhide' as const },
              { type: 'separator' as const },
              { role: 'quit' as const },
            ],
          },
        ]
      : []),
    { role: 'fileMenu' },
    {
      label: 'Edit',
      submenu: [
        { id: 'undo', label: undoLabel(undo), accelerator: 'CmdOrCtrl+Z', enabled: undo !== null, click: () => send('undo') },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        ...(isMac ? [{ role: 'pasteAndMatchStyle' as const }] : []),
        { role: 'delete' },
        { role: 'selectAll' },
        { type: 'separator' },
        { id: 'find', label: 'Find', accelerator: 'CmdOrCtrl+F', click: () => send('find') },
        ...(isMac ? [{ type: 'separator' as const }, { label: 'Speech', submenu: [{ role: 'startSpeaking' as const }, { role: 'stopSpeaking' as const }] }] : []),
      ],
    },
    { role: 'viewMenu' },
    { role: 'windowMenu' },
    { role: 'help', submenu: isMac ? [] : updates }, // macOS puts its search of the menus there
  ]
}
