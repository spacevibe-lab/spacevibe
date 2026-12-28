// What the menu bar and the page tell each other. The menu holds ⌘F and ⌘Z, so macOS shows the keys beside the commands;
// the page knows what they mean at that moment.
export const MENU_COMMANDS = ['find', 'undo'] as const
export type MenuCommand = (typeof MENU_COMMANDS)[number]

// What Edit › Undo would do now: undo typing, undo the change named here, or nothing (null).
export type UndoTarget = { kind: 'typing' } | { kind: 'change'; label: string } | null

export const isMenuCommand = (value: unknown): value is MenuCommand => (MENU_COMMANDS as readonly unknown[]).includes(value)

export function isUndoTarget(value: unknown): value is UndoTarget {
  if (value === null) return true
  const target = value as { kind?: unknown; label?: unknown } | undefined
  return target?.kind === 'typing' || (target?.kind === 'change' && typeof target.label === 'string')
}
