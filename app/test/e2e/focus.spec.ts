// Where the keyboard is after a page opens, a panel or a dialog closes, and a write or its Undo is done (BL-FRAME-3).
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { makeFixtureHome, type FixtureHome } from '../fixture'
import { launchApp } from '../launch'
import { addMockMcp } from '../mcp-home'

let home: FixtureHome
let app: ElectronApplication
let page: Page

test.beforeEach(async () => {
  home = makeFixtureHome()
  addMockMcp(home)
  app = await launchApp(home.env)
  page = await app.firstWindow()
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(page.getByText('Logs scanned just now')).toBeVisible()
})
test.afterEach(async () => {
  await app.close()
  home.remove()
})

const LISTS = [['2', 'Hooks'], ['3', 'Rules'], ['4', 'MCP servers'], ['5', 'Skills'], ['6', 'Subagents'], ['9', 'Activity']] as const
const nav = (label: string) => page.locator('[data-slot="sidebar-menu-button"]').filter({ has: page.getByText(label, { exact: true }) })
const list = () => page.locator('main [role="listbox"]:focus')
const names = () => page.getByRole('option').evaluateAll((all) => all.map((o) => o.textContent))
const place = () => page.evaluate(() => {
  const all = [...document.querySelectorAll('[role="option"]')]
  const id = document.activeElement?.getAttribute('aria-activedescendant')
  return id ? all.findIndex((o) => o.id === id) : -1
})
const panel = () => page.getByRole('complementary')
const shown = () => page.evaluate(() => document.activeElement?.matches(':focus-visible'))
const press = (key: string) => page.keyboard.press(key)
const open = async (key: string) => {
  await press(`Meta+${key}`)
  await expect(page.getByRole('option').first()).toBeVisible()
  await expect(list()).toHaveCount(1)
}

for (const [key, label] of LISTS) {
  test(`${label}: a key opens the page on its list, and Escape in the panel goes back to the row`, async () => {
    await open(key)
    await press('ArrowDown')
    await press('ArrowDown')
    const at = await page.locator('[role="option"]').evaluateAll((all) => all.findIndex((o) => o.ariaSelected === 'true'))
    expect(at).toBeGreaterThan(0)
    await panel().getByRole('button', { name: 'Close' }).focus()
    await press('Escape')
    await expect(panel()).toHaveCount(0)
    await expect(list()).toHaveCount(1)
    expect(await place()).toBe(at)
    await press('Enter') // opens the same row again
    await expect(page.getByRole('option').nth(at)).toHaveAttribute('aria-selected', 'true')
    await panel().getByRole('button', { name: 'Close' }).focus()
    await press('Enter')
    await expect(panel()).toHaveCount(0)
    await expect(list()).toHaveCount(1)
  })
}

for (const [key, label] of LISTS.slice(0, 5)) {
  test(`${label}: Remove goes on to the next row, and Undo back to the one that returned`, async () => {
    await open(key)
    const remove = panel().getByRole('button', { name: 'Remove…', exact: true })
    await press('ArrowDown')
    await press('ArrowDown')
    for (let i = 0; i < 20 && (await remove.count()) === 0; i++) await press('ArrowDown')
    const before = await names()
    const at = await place()
    await remove.focus()
    await press('Enter')
    const dialog = page.getByRole('alertdialog')
    await expect(dialog).toBeVisible()
    await press('Escape')
    await expect(remove).toBeFocused() // a dialog that is called off gives the focus back
    await press('Enter')
    for (const box of await dialog.getByRole('checkbox').all()) if (!(await box.isChecked())) await box.click()
    await dialog.getByRole('button', { name: 'Remove', exact: true }).focus()
    await press('Enter')
    await expect(page.getByRole('option')).toHaveCount(before.length - 1)
    await expect(panel()).toHaveCount(0)
    await expect(list()).toHaveCount(1)
    expect((await names())[await place()]).toBe(before[at + 1])

    await press('Alt+t')
    await page.locator('[data-sonner-toast]').getByRole('button', { name: 'Undo' }).focus()
    await press('Enter')
    await expect(page.locator('[data-sonner-toast]').filter({ hasText: 'Undone' })).toBeVisible()
    await expect(page.getByRole('option')).toHaveCount(before.length)
    await expect(list()).toHaveCount(1)
    expect(await place()).toBe(at)
  })
}

test('⌘Z puts the keyboard back on the list when the Undo fills an empty one, and after its question', async () => {
  await open('5')
  const undo = () => app.evaluate(({ Menu }) => Menu.getApplicationMenu()!.getMenuItemById('undo')!.click())
  const filter = page.getByRole('textbox', { name: 'Filter skills' })
  await filter.fill('tdd')
  await page.getByRole('listbox').focus()
  await press('ArrowDown')
  await panel().getByRole('button', { name: 'Remove…', exact: true }).focus()
  await press('Enter')
  await page.getByRole('alertdialog').getByRole('button', { name: 'Remove', exact: true }).focus()
  await press('Enter')
  await expect(page.getByText('No skill matches this filter.')).toBeVisible()
  await undo()
  await expect(page.getByRole('option')).toHaveCount(1)
  await expect(list()).toHaveCount(1)

  await page.getByRole('option').hover()
  await page.getByRole('button', { name: 'Add tdd to Codex' }).first().click()
  await expect(page.locator('[data-sonner-toast]').filter({ hasText: 'Added skill tdd' })).toBeVisible()
  await expect(list()).toHaveCount(1)
  await page.evaluate(() => {
    const now = Date.now // past the toast's 10 seconds, so ⌘Z asks
    const real = Date
    globalThis.Date = class extends real {
      constructor(...args: [] | [string]) {
        super(...((args.length ? args : [now() + 60_000]) as [string]))
      }
      static now = () => now() + 60_000
    } as DateConstructor
  })
  for (const answer of ['Cancel', 'Undo']) {
    await undo()
    await page.getByRole('alertdialog').getByRole('button', { name: answer }).focus()
    await press('Enter')
    await expect(page.getByRole('alertdialog')).toHaveCount(0)
    await expect(list()).toHaveCount(1)
  }
  await expect(page.locator('[data-sonner-toast]').filter({ hasText: 'Undone: Added' })).toBeVisible()
  await expect(list()).toHaveCount(1)
})

test('a click on a row action leaves the arrow keys working, and typing stays where it is', async () => {
  await open('5')
  await page.locator('[role="option"][data-name="tdd"]').hover()
  await page.getByRole('button', { name: 'Add tdd to Codex' }).first().click()
  await expect(page.locator('[data-sonner-toast]').filter({ hasText: 'Added skill tdd' })).toBeVisible()
  await expect(list()).toHaveCount(1)
  const filter = page.getByRole('textbox', { name: 'Filter skills' })
  await filter.focus()
  await page.keyboard.type('no such skill')
  await expect(page.getByText('No skill matches this filter.')).toBeVisible()
  await filter.fill('')
  await expect(page.getByRole('option').first()).toBeVisible()
  await expect(filter).toBeFocused()
})

test('a page opened by a click takes the keyboard to its list; Enter in the sidebar stays there', async () => {
  await nav('Skills').click()
  await expect(list()).toHaveCount(1)
  expect(await shown()).toBe(false)
  await press('Meta+6')
  await expect(page.getByRole('listbox', { name: 'Subagents' })).toBeFocused()
  expect(await shown()).toBe(true) // the frame says which row the keys are on
  await nav('Hooks').focus()
  await press('Enter')
  await expect(page.getByRole('option').first()).toBeVisible()
  await expect(nav('Hooks')).toBeFocused()
  await press('Meta+2') // the page that is open already
  await expect(list()).toHaveCount(1)
  await press('Meta+1')
  await expect(page.locator('[data-open]').first()).toBeFocused()
  await press('Meta+7') // no list there: Tab goes on into the page, not back to the sidebar
  await expect(page.locator('main button').first()).toBeVisible()
  await press('Tab')
  await expect(page.locator('main :focus')).toHaveCount(1)
})
