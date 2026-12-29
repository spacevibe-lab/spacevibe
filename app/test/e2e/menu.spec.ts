// ⌘F and ⌘Z of the built app on a synthetic home. Playwright's keys do not reach the menu bar, so the tests press its items.
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { chmodSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { makeFixtureHome, type FixtureHome } from '../fixture'
import { dyingCore } from '../dying-core'
import { launchApp } from '../launch'
import { addMockMcp } from '../mcp-home'

let home: FixtureHome
let app: ElectronApplication
let page: Page

const press = (id: 'undo' | 'find') => app.evaluate(({ Menu }, id) => Menu.getApplicationMenu()!.getMenuItemById(id)!.click(), id)
const undoItem = () => app.evaluate(({ Menu }) => {
  const { label, enabled } = Menu.getApplicationMenu()!.getMenuItemById('undo')!
  return { label, enabled }
})
const goTo = (label: string) => page.locator('[data-slot="sidebar-menu-button"]').filter({ has: page.getByText(label, { exact: true }) }).click()
const toast = (text: string | RegExp) => page.locator('[data-sonner-toast]').filter({ hasText: text })
const row = (name: string) => page.locator(`[role="option"][data-name="${name}"]`)
const filter = (what: string) => page.getByRole('textbox', { name: `Filter ${what}` })
const inCodex = (name: string) => existsSync(join(home.dir, '.codex', 'skills', name)) || existsSync(join(home.dir, '.agents', 'skills', name))

test.beforeEach(async () => {
  home = makeFixtureHome()
  addMockMcp(home)
  app = await launchApp(home.env)
  page = await app.firstWindow()
  await page.setViewportSize({ width: 1440, height: 900 })
  await goTo('Skills')
  await expect(page.getByText('Logs scanned just now')).toBeVisible()
})
test.afterEach(async () => {
  await app.close()
  home.remove()
})

const addToCodex = async (name: string) => {
  await row(name).hover()
  await page.getByRole('button', { name: `Add ${name} to Codex` }).first().click()
  await expect(toast(`Added skill ${name}`)).toBeVisible()
  await expect.poll(async () => (await undoItem()).enabled).toBe(true)
}

test('⌘F goes to the filter of each page that has one', async () => {
  for (const [label, what] of [['Hooks', 'hooks'], ['Rules', 'rules'], ['MCP servers', 'servers'], ['Skills', 'skills'], ['Subagents', 'subagents'], ['Usage', 'projects'], ['Activity', 'sessions']]) {
    await goTo(label)
    await expect(filter(what)).toBeVisible()
    await press('find')
    await expect(filter(what)).toBeFocused()
  }
  // A second ⌘F selects what is there, so the next word replaces it.
  await goTo('Skills')
  await filter('skills').fill('tdd')
  await page.getByRole('listbox', { name: 'Skills' }).focus()
  await press('find')
  await expect(filter('skills')).toBeFocused()
  await page.keyboard.type('exp')
  await expect(filter('skills')).toHaveValue('exp')
  await goTo('Settings')
  await press('find') // no filter there
  await expect(page.locator('main h1')).toHaveText('Settings')
})

test('⌘Z undoes the changes from the newest back, and the menu names each', async () => {
  expect(await undoItem()).toEqual({ label: 'Undo', enabled: false })
  await addToCodex('tdd')
  await addToCodex('ponytail')
  expect((await undoItem()).label).toMatch(/^Undo: Added skill ponytail/)
  expect([inCodex('tdd'), inCodex('ponytail')]).toEqual([true, true])

  await goTo('Limits') // it works from any page
  await press('undo')
  await press('undo') // while the first one runs: it must not take the older change too
  await expect(toast(/^Undone: Added skill ponytail/)).toBeVisible()
  await expect.poll(async () => (await undoItem()).label).toMatch(/^Undo: Added skill tdd/)
  expect([inCodex('tdd'), inCodex('ponytail')]).toEqual([true, false])

  await press('undo')
  await expect(toast(/^Undone: Added skill tdd/)).toBeVisible()
  await expect.poll(undoItem).toEqual({ label: 'Undo', enabled: false })
  expect(inCodex('tdd')).toBe(false)
})

test('⌘Z in a field undoes the typing and no change', async () => {
  await addToCodex('tdd')
  await filter('skills').focus()
  await page.keyboard.type('expl')
  await expect.poll(undoItem).toEqual({ label: 'Undo', enabled: true })
  await press('undo')
  await expect(filter('skills')).not.toHaveValue('expl')
  for (let i = 0; i < 4; i++) await press('undo') // Chromium can take a word back in parts
  await expect(filter('skills')).toHaveValue('')
  await expect(row('tdd')).toBeVisible()
  await press('undo') // nothing typed is left
  await expect(filter('skills')).toHaveValue('')
  await expect(toast(/^Undone/)).toHaveCount(0)
  expect(inCodex('tdd')).toBe(true)

  await page.getByRole('listbox', { name: 'Skills' }).focus()
  await expect.poll(async () => (await undoItem()).label).toMatch(/^Undo: Added skill tdd/)
  await press('undo')
  await expect(toast(/^Undone/)).toBeVisible()
  expect(inCodex('tdd')).toBe(false)
})

test('⌘Z asks before it takes away a skill added a while ago, and does nothing under a dialog', async () => {
  await addToCodex('tdd')
  await page.evaluate(() => {
    const real = Date
    globalThis.Date = class extends real {
      constructor(...args: [] | [string]) {
        super(...((args.length ? args : [real.now() + 60_000]) as [string]))
      }
      static now = () => real.now() + 60_000
    } as DateConstructor
  })
  await press('undo')
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toContainText('Undo this change?')
  await press('undo')
  await press('find')
  await expect(dialog.locator(':focus')).toHaveCount(1)
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toHaveCount(0)
  expect(inCodex('tdd')).toBe(true)

  await press('undo')
  await dialog.getByRole('button', { name: 'Undo' }).click()
  await expect(toast(/^Undone/)).toBeVisible()
  expect(inCodex('tdd')).toBe(false)
})

test('⌘Z says why when the core refuses, and works once the cause is gone', async () => {
  await row('tdd').click({ position: { x: 60, y: 28 } })
  await page.getByRole('complementary', { name: 'tdd' }).getByRole('button', { name: 'Remove…', exact: true }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click()
  await expect(toast('Removed skill tdd')).toBeVisible()
  const folder = join(home.dir, '.claude', 'skills', 'tdd')
  mkdirSync(folder) // something else took the path
  await expect.poll(async () => (await undoItem()).label).toMatch(/^Undo: Removed skill tdd/)
  await press('undo')
  await expect(toast('Not undone: Removed skill tdd')).toBeVisible()
  await expect.poll(async () => (await undoItem()).label).toMatch(/^Undo: Removed skill tdd/)
  rmSync(folder, { recursive: true })
  await press('undo')
  await expect(toast(/^Undone: Removed skill tdd/)).toBeVisible()
  expect(existsSync(join(folder, 'SKILL.md'))).toBe(true)
})

test('⌘Z never takes an older change when the core died before it answered the newest', async () => {
  await app.close()
  const core = join(home.dir, 'dying-core')
  writeFileSync(core, dyingCore('ponytail'))
  chmodSync(core, 0o755)
  app = await launchApp(home.env, { core })
  page = await app.firstWindow()
  await page.setViewportSize({ width: 1440, height: 900 })
  await goTo('Skills')
  await expect(page.getByText('Logs scanned just now')).toBeVisible()
  await addToCodex('tdd')
  await row('ponytail').hover()
  await page.getByRole('button', { name: 'Add ponytail to Codex' }).first().click()
  await expect(toast('it may or may not have happened')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remove ponytail from Codex' }).first()).toBeAttached()
  await expect.poll(undoItem).toEqual({ label: 'Undo', enabled: false })
  await press('undo')
  await expect(toast(/^Undone/)).toHaveCount(0)
  expect([inCodex('tdd'), inCodex('ponytail')]).toEqual([true, true])
})

test('⌘Z has nothing left once Settings undid the change', async () => {
  await addToCodex('tdd')
  await goTo('Settings')
  const change = page.getByRole('region', { name: 'Changes' }).getByRole('listitem').filter({ hasText: 'Added skill tdd' })
  await change.hover()
  await change.getByRole('button', { name: /^Undo/ }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Undo' }).click()
  await expect(toast(/^Undone/)).toBeVisible()
  await expect.poll(undoItem).toEqual({ label: 'Undo', enabled: false })
})
