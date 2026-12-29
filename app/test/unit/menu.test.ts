import type { MenuItemConstructorOptions } from 'electron'
import { describe, expect, it, vi } from 'vitest'
import { menuTemplate } from '../../src/main/menu'
import { isMenuCommand, isUndoTarget, type UndoTarget } from '../../src/shared/menu'

const edit = (undo: UndoTarget, send = vi.fn(), platform: NodeJS.Platform = 'darwin') =>
  menuTemplate(undo, send, [], platform).find((m) => m.label === 'Edit')!.submenu as MenuItemConstructorOptions[]
const item = (id: string, items: MenuItemConstructorOptions[]) => items.find((i) => i.id === id)!

describe('the menu bar', () => {
  it('names the change Undo takes back, and is off when there is none', () => {
    expect(item('undo', edit(null))).toMatchObject({ label: 'Undo', enabled: false, accelerator: 'CmdOrCtrl+Z' })
    expect(item('undo', edit({ kind: 'typing' }))).toMatchObject({ label: 'Undo', enabled: true })
    expect(item('undo', edit({ kind: 'change', label: 'Removed tdd from Codex' }))).toMatchObject({ label: 'Undo: Removed tdd from Codex', enabled: true })
  })

  it('shows a long label short, on one line and with its &', () => {
    const { label } = item('undo', edit({ kind: 'change', label: `Removed a && b\n${'x'.repeat(200)}` }))
    expect(label).toBe(`Undo: Removed a &&&& b ${'x'.repeat(44)}…`)
  })

  it('sends Find and Undo to the page and leaves the other editing keys to the system', () => {
    const send = vi.fn()
    const items = edit({ kind: 'typing' }, send)
    for (const id of ['find', 'undo']) (item(id, items).click as () => void)()
    expect(send.mock.calls).toEqual([['find'], ['undo']])
    expect(item('find', items).accelerator).toBe('CmdOrCtrl+F')
    expect(items.map((i) => i.role).filter(Boolean)).toEqual(['redo', 'cut', 'copy', 'paste', 'pasteAndMatchStyle', 'delete', 'selectAll'])
  })

  it('has the app menu on macOS only', () => {
    const roles = (platform: NodeJS.Platform) => menuTemplate(null, vi.fn(), [], platform).map((m) => m.role ?? m.label)
    expect(roles('darwin')).toEqual(['appMenu', 'fileMenu', 'Edit', 'viewMenu', 'windowMenu', 'help'])
    expect(roles('linux')).toEqual(['fileMenu', 'Edit', 'viewMenu', 'windowMenu', 'help'])
  })

  it('puts the update items under About on macOS and in Help elsewhere', () => {
    const update = { id: 'update-action', label: 'Check for Updates…' }
    const items = (platform: NodeJS.Platform, role: string) =>
      menuTemplate(null, vi.fn(), [update], platform).find((m) => m.role === role)!.submenu as MenuItemConstructorOptions[]
    expect(items('darwin', 'appMenu').slice(0, 2)).toEqual([{ role: 'about' }, update])
    expect(items('darwin', 'appMenu').at(-1)).toEqual({ role: 'quit' })
    expect(items('darwin', 'help')).toEqual([])
    expect(items('linux', 'help')).toEqual([update])
  })

  it('takes nothing else over the bridge', () => {
    for (const ok of [null, { kind: 'typing' }, { kind: 'change', label: 'x' }]) expect(isUndoTarget(ok)).toBe(true)
    for (const bad of [undefined, 'typing', {}, { kind: 'change' }, { kind: 'change', label: 1 }]) expect(isUndoTarget(bad)).toBe(false)
    expect(isMenuCommand('find')).toBe(true)
    expect(isMenuCommand('quit')).toBe(false)
  })
})
