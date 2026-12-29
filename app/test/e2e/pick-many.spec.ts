// Picking several rows on Skills, Subagents, Hooks and Rules of the built app and changing them in one write
// (BL-SKILLS-14, BL-RULES-7): what is offered, that the write reaches the disk, and that one Undo takes all of it back.
// WINCH_SHOT_DIR also writes a picture of each state.
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { makeFixtureHome, type FixtureHome } from '../fixture'
import { addInlineHooks, addMockHooks, reviewCodexHooks } from '../hooks-home'
import { launchApp } from '../launch'
import { addOddRules, editPermissions, globalSettings, projectSettings } from '../rules-home'

let home: FixtureHome
let app: ElectronApplication
let page: Page

const row = (name: string) => page.locator(`[role="option"][data-name="${name}"]`)
const rule = (text: string, file = 'Global') => page.getByRole('region', { name: file, exact: true }).locator(`[role="option"][data-rule='${text}']`)
const toast = (text: string | RegExp) => page.locator('[data-sonner-toast]').filter({ hasText: text })
const undo = (text: string) => toast(text).getByRole('button', { name: 'Undo' }).click()
const metric = (label: RegExp) => page.getByRole('group', { name: 'Summary' }).getByRole('button', { name: label }).click()
const bar = () => page.getByRole('region', { name: 'Selection' })
const inBar = (name: string | RegExp) => bar().getByRole('button', { name, exact: typeof name === 'string' })
const select = () => page.getByRole('button', { name: 'Select', exact: true })
const dialog = () => page.getByRole('alertdialog')
const confirm = () => dialog().getByRole('button', { name: 'Remove', exact: true })
const ticked = () => page.locator('[role="option"][aria-selected="true"]')
const file = (...parts: string[]) => join(home.dir, ...parts)

// Every file and link of both agents, with its bytes or its target.
function disk(): Record<string, string> {
  const out: Record<string, string> = {}
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name)
      const stat = lstatSync(path)
      if (stat.isSymbolicLink()) out[relative(home.dir, path)] = `-> ${readlinkSync(path)}`
      else if (stat.isDirectory()) walk(path)
      else out[relative(home.dir, path)] = readFileSync(path, 'utf8')
    }
  }
  for (const root of ['.claude', '.codex', '.agents', 'work']) if (existsSync(file(root))) walk(file(root))
  return out
}

async function shot(name: string) {
  const dir = process.env.WINCH_SHOT_DIR
  if (!dir) return
  mkdirSync(dir, { recursive: true })
  await page.waitForTimeout(250) // let open and close animations finish
  await page.screenshot({ path: join(dir, `${name}.png`) })
}

async function open(label: 'Skills' | 'Subagents' | 'Hooks' | 'Rules') {
  app = await launchApp(home.env)
  page = await app.firstWindow()
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.locator('[data-slot="sidebar-menu-button"]').filter({ has: page.getByText(label, { exact: true }) }).click()
  await expect(page.locator('main h1')).toHaveText(label)
  await expect(page.getByText('Logs scanned just now')).toBeVisible()
}

test.beforeEach(() => {
  home = makeFixtureHome()
})
test.afterEach(async () => {
  await app.close()
  home.remove()
})

test('adds the picked skills to an agent at once, and one Undo takes them away', async () => {
  const before = disk()
  await open('Skills')
  await metric(/^Missing in Codex/)
  await expect(bar()).toHaveCount(0)
  await select().click()
  await expect(select()).toHaveAttribute('aria-pressed', 'true')
  await expect(bar()).toContainText('Click a skill to select it')
  await expect(inBar('Add to…')).toBeDisabled()
  await page.getByRole('checkbox', { name: 'Select every skill shown' }).click()
  await expect(ticked()).toHaveCount(5)
  await expect(bar()).toContainText('5 selected')
  await shot('skills-all')
  await inBar('Add to…').click()
  await expect(page.getByRole('menuitem', { name: /^Claude Code/ })).toBeDisabled()
  await expect(page.getByRole('menuitem', { name: /^Claude Code/ })).toContainText('Already has them')
  await expect(page.getByRole('menuitem', { name: /^Codex/ })).toHaveText(/5$/)
  await shot('skills-add-menu')
  await page.getByRole('menuitem', { name: /^Codex/ }).click()
  await expect(toast('Added 5 skills to Codex')).toContainText('and 2 more')
  await expect(ticked()).toHaveCount(0)
  await shot('skills-added')
  expect(Object.keys(disk()).filter((p) => p.startsWith('.codex/skills/') && p.endsWith('SKILL.md') && !(p in before))).toHaveLength(5)
  await undo('Added 5 skills to Codex')
  await expect(toast('Undone: Added 5 skills to Codex')).toBeVisible()
  expect(disk()).toEqual(before)
})

test('removes the picked skills from the ticked agents, and says what stays and why', async () => {
  // Codex reads tdd through a link into Claude Code's folder, so it cannot go from Claude Code alone.
  rmSync(file('.codex/skills/tdd'), { recursive: true, force: true })
  symlinkSync(file('.claude/skills/tdd'), file('.codex/skills/tdd'))
  const before = disk()
  await open('Skills')
  await select().click()
  for (const name of ['tdd', 'explain', 'review-change']) await row(name).click()
  await expect(inBar(/^Remove/)).toBeEnabled()
  await inBar(/^Remove/).click()
  await expect(dialog()).toContainText('Remove 3 skills?')
  await expect(dialog()).toContainText('Choose where to remove them from.')
  await expect(confirm()).toBeDisabled()
  await dialog().getByRole('checkbox', { name: /^Claude Code/ }).click()
  await expect(dialog()).toContainText('Remove 2 skills?')
  await expect(dialog().getByRole('list', { name: /^Not removed/ })).toHaveText('tddCodex reads the same file')
  await shot('skills-remove-one-agent')
  await dialog().getByRole('checkbox', { name: /^Codex/ }).click()
  await expect(dialog()).toContainText('Remove 3 skills?')
  await expect(dialog()).toContainText('They are then in no agent.')
  await expect(dialog().getByRole('list', { name: /^Skills to remove/ })).toContainText('~/.codex/skills/tdd')
  await shot('skills-remove-both')
  await confirm().click()
  await expect(toast('Removed 3 skills from Claude Code and Codex')).toBeVisible()
  await expect(row('tdd')).toHaveCount(0)
  expect(existsSync(file('.claude/skills/tdd'))).toBe(false)
  await undo('Removed 3 skills')
  await expect(row('tdd')).toBeVisible()
  expect(disk()).toEqual(before)
})

test('picks with the keyboard and with Shift, keeps off read-only rows, and Escape ends it', async () => {
  await open('Skills')
  await row('tdd').click({ position: { x: 40, y: 20 } })
  await expect(page.getByRole('complementary', { name: 'tdd' })).toBeVisible()
  await select().click()
  await expect(page.getByRole('complementary', { name: 'tdd' })).toHaveCount(0)
  const list = page.getByRole('listbox', { name: 'Skills' })
  await list.focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(ticked()).toHaveCount(2)
  await expect(page.getByRole('option').nth(1)).toHaveAttribute('aria-selected', 'false')
  await shot('skills-keys')
  await expect(page.getByRole('checkbox', { name: 'Select every skill shown' })).toHaveAttribute('aria-checked', 'mixed')
  await page.keyboard.press('ControlOrMeta+a')
  await expect(ticked()).toHaveCount(9) // of 11: a plugin's and a project's stay out
  await expect(page.locator('[role="option"][aria-disabled="true"]')).toHaveCount(2)
  await page.locator('[role="option"][aria-disabled="true"]').first().click({ force: true })
  await expect(ticked()).toHaveCount(9)
  await inBar('Clear').press('Enter')
  await expect(ticked()).toHaveCount(0)
  await expect(list).toBeFocused()
  await page.getByRole('option').nth(1).click()
  await page.getByRole('option').nth(4).click({ modifiers: ['Shift'] })
  await expect(ticked()).toHaveCount(4)
  await list.focus()
  await page.keyboard.press('Escape')
  await expect(bar()).toHaveCount(0)
  await expect(ticked()).toHaveCount(0)
  await select().click()
  await inBar('Done').click()
  await expect(select()).toBeFocused()
})

test('a write takes only the ticked rows the filter shows', async () => {
  await open('Skills')
  await select().click()
  await row('tdd').click()
  await row('explain').click()
  await page.getByRole('textbox', { name: 'Filter skills' }).fill('explain')
  await expect(bar()).toContainText('1 selected1 more hidden by the filter')
  await inBar(/^Remove/).click()
  await expect(dialog()).toContainText('Remove 1 skill?')
  await dialog().getByRole('checkbox').first().click()
  await confirm().click()
  await expect(toast(/^Removed /)).toBeVisible()
  await expect(inBar(/^Remove/)).toBeFocused()
  // The hidden one was not written, so it is still ticked when it is back.
  await page.getByRole('textbox', { name: 'Filter skills' }).fill('')
  await expect(bar()).toContainText('1 selected')
  await expect(row('tdd')).toHaveAttribute('aria-selected', 'true')
})

test('a logo of a row does nothing of its own while rows are picked', async () => {
  const before = disk()
  await open('Skills')
  await select().click()
  const box = (await row('tdd').getByRole('img', { name: /^Claude Code/ }).boundingBox())!
  await page.mouse.click(box.x + 6, box.y + 12)
  await expect(ticked()).toHaveCount(1)
  await expect(page.locator('[data-sonner-toast]')).toHaveCount(0)
  expect(disk()).toEqual(before)
})

test('refuses the whole batch when a skill changed since the list was read', async () => {
  await open('Skills')
  await select().click()
  await row('tdd').click()
  await row('explain').click()
  await inBar(/^Remove/).click()
  await dialog().getByRole('checkbox', { name: /^Claude Code/ }).click()
  rmSync(file('.codex/skills/explain'), { recursive: true })
  const before = disk()
  await confirm().click()
  await expect(toast('changed since the list was read, so nothing was removed')).toBeVisible()
  expect(disk()).toEqual(before)
  await expect(ticked()).toHaveCount(2)
})

test('adds and removes picked subagents', async () => {
  const before = disk()
  await open('Subagents')
  await metric(/^Missing in Codex/)
  await select().click()
  await page.getByRole('checkbox', { name: 'Select every subagent shown' }).click()
  const n = await ticked().count()
  await inBar('Add to…').click()
  await expect(page.getByRole('menuitem', { name: /^Codex/ })).toContainText('Drops some fields, such as')
  await shot('subagents-add-menu')
  await page.getByRole('menuitem', { name: /^Codex/ }).click()
  await expect(toast(`Added ${n} subagents to Codex`)).toBeVisible()
  await undo(`Added ${n} subagents to Codex`)
  await expect(toast('Undone')).toBeVisible()
  expect(disk()).toEqual(before)
  await expect(ticked()).toHaveCount(0)
  await page.getByRole('option').first().click()
  await page.getByRole('option').nth(1).click()
  await inBar(/^Remove/).click()
  await shot('subagents-remove')
  await confirm().click()
  await expect(toast('Removed 2 subagents from Claude Code')).toBeVisible()
  await undo('Removed 2 subagents')
  await expect(toast('Undone: Removed 2 subagents')).toBeVisible()
  expect(disk()).toEqual(before)
})

test('adds picked Codex hooks to Claude Code and removes picked hooks, each with one Undo', async () => {
  addMockHooks(home)
  addInlineHooks(home)
  const before = disk()
  await open('Hooks')
  await select().click()
  for (const name of ['codex-banner.sh', 'save-notes.sh', 'load-context.sh']) await row(name).click()
  await shot('hooks-picked')
  await inBar('Add to…').click()
  await expect(page.getByRole('menuitem')).toHaveText(/Claude Code.*Drops some fields, such as async.*2 of 3$/)
  await shot('hooks-add-menu')
  await page.getByRole('menuitem').click()
  await expect(toast('Added 2 hooks to Claude Code')).toContainText('codex-banner.sh, save-notes.sh')
  await expect(inBar('Add to…')).toBeFocused()
  expect(readFileSync(file('.claude/settings.json'), 'utf8')).toContain('save-notes.sh')
  await undo('Added 2 hooks')
  await expect(toast('Undone: Added 2 hooks')).toBeVisible()
  expect(disk()).toEqual(before)

  // Only what was written loses its tick.
  await expect(ticked()).toHaveCount(1)
  for (const name of ['notify-done.sh', 'save-notes.sh']) await row(name).click()
  await inBar('Remove 2 of 3…').click()
  await expect(dialog()).toContainText('Remove 2 hooks?')
  await expect(dialog()).toContainText(/Codex ?has 2/)
  await dialog().getByRole('checkbox', { name: /^Codex/ }).click()
  await expect(dialog()).toContainText('Remove 1 hook?')
  await expect(dialog().getByRole('list', { name: /^Not removed/ })).toContainText('Not in Codex')
  await dialog().getByRole('checkbox', { name: /^Claude Code/ }).click()
  await expect(dialog()).toContainText('Remove 2 hooks?')
  await shot('hooks-remove')
  await confirm().click()
  await expect(toast('Removed 2 hooks from Claude Code')).toBeVisible()
  await expect(row('load-context.sh')).toHaveCount(0)
  await undo('Removed 2 hooks')
  await expect(row('load-context.sh')).toBeVisible()
  expect(disk()).toEqual(before)
})

test('says before a removal of picked hooks which other Codex hooks stop running', async () => {
  const hooksFile = file('.codex/hooks.json')
  const codex = JSON.parse(readFileSync(hooksFile, 'utf8'))
  for (const name of ['log-session', 'play-sound', 'say-bye']) codex.hooks.Stop.push({ hooks: [{ type: 'command', command: `~/.codex/${name}.sh` }] })
  writeFileSync(hooksFile, JSON.stringify(codex))
  reviewCodexHooks(home, 'hooks.json', ['stop:1:0', 'stop:2:0', 'stop:3:0'])
  await open('Hooks')
  await select().click()
  for (const name of ['notify-done.sh', 'log-session.sh']) await row(name).click()
  await inBar('Remove…').click()
  const agent = (name: RegExp) => dialog().getByRole('checkbox', { name })
  await expect(dialog()).not.toContainText('Codex will also stop')
  await agent(/^Codex/).click()
  // The picked hooks go themselves, so only the ones behind them are named.
  await expect(dialog()).toContainText('Codex will also stop running 2 other hooks until you review them again with /hooks in Codex: play-sound.sh, say-bye.sh.')
  await shot('hooks-remove-codex-moves-others')
  await agent(/^Codex/).click()
  await agent(/^Claude Code/).click()
  await expect(dialog()).not.toContainText('Codex will also stop')
})

test('changes and removes picked rules of several files as one change', async () => {
  addOddRules(home)
  editPermissions(projectSettings(home, 'spacevibe-api'), (p) => p.allow.push('NotebookEdit'))
  const before = disk()
  await open('Rules')
  await metric(/^Whole tool/)
  await select().click()
  await page.getByRole('checkbox', { name: 'Select every rule shown' }).click()
  const n = await ticked().count()
  expect(n).toBeGreaterThan(3)
  await shot('rules-all')
  await inBar('Change to…').click()
  await expect(page.getByRole('menuitem')).toHaveText([`Ask${n}`, `Deny${n}`])
  await shot('rules-change-menu')
  await page.getByRole('menuitem', { name: /^Ask/ }).click()
  await page.mouse.move(5, 5) // the menu was over the list, which holds its rows while the pointer is on it
  await expect(toast(new RegExp(`Changed ${n} rules to Ask in \\d files`))).toBeVisible()
  await expect(page.getByText('No rule matches this filter.')).toBeVisible()
  await expect(inBar('Change to…')).toBeFocused()
  expect(JSON.parse(readFileSync(globalSettings(home), 'utf8')).permissions.ask).toContain('NotebookEdit')
  await undo(`Changed ${n} rules`)
  await expect(ticked()).toHaveCount(0)
  await expect(toast('Undone: Changed')).toBeVisible()
  expect(disk()).toEqual(before)

  await metric(/^All rules/)
  await rule('NotebookEdit').click()
  await rule('NotebookEdit', 'spacevibe-api · shared').click()
  await inBar(/^Remove/).click()
  await expect(dialog()).toContainText('Remove 2 rules?')
  await expect(dialog()).toContainText('until one of the files changes')
  await shot('rules-remove')
  await confirm().click()
  await expect(toast('Removed 2 rules in 2 files')).toContainText('Global, spacevibe-api · shared')
  await expect(rule('NotebookEdit')).toHaveCount(0)
  await undo('Removed 2 rules')
  await expect(rule('NotebookEdit')).toBeVisible()
  expect(disk()).toEqual(before)
})

test('never loosens a picked rule, and walks the files with the keyboard', async () => {
  await open('Rules')
  await metric(/^Deny/)
  await select().click()
  await page.getByRole('listbox').first().focus()
  await page.keyboard.press('ControlOrMeta+a')
  await expect(ticked()).toHaveCount(5)
  await expect(inBar('Change to…')).toBeDisabled()
  await page.keyboard.press('ControlOrMeta+a')
  await expect(ticked()).toHaveCount(0)
  await page.keyboard.press('End')
  await page.keyboard.press('Space')
  await expect(page.getByRole('option').last()).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('listbox').last()).toBeFocused()
})

// A folder that is a link loop: SpaceVibe cannot say what Codex has.
test('does not call a skill gone where SpaceVibe could not look', async () => {
  rmSync(file('.agents'), { recursive: true, force: true })
  mkdirSync(file('.agents'))
  symlinkSync('skills', file('.agents/skills'))
  await open('Skills')
  await select().click()
  await row('explain').click()
  await row('ponytail').click()
  await inBar(/^Remove/).click()
  for (const box of await dialog().getByRole('checkbox').all()) await box.click()
  await expect(dialog()).toContainText('could not be read')
  await expect(dialog()).not.toContainText('in no agent')
  await expect(dialog()).not.toContainText('Not in Codex')
  await expect(dialog()).not.toContainText('Codex will no longer have')
  await shot('skills-unread')
})

test('Capabilities stays under the pointer while rows are ticked', async () => {
  await open('Rules')
  await select().click()
  await page.getByRole('option').first().click()
  const last = page.getByRole('button', { name: /^Capabilities of/ }).last()
  await last.scrollIntoViewIfNeeded()
  const y = (await last.boundingBox())!.y
  await last.click()
  await expect(page.getByRole('complementary')).toBeVisible()
  expect(Math.abs((await last.boundingBox())!.y - y)).toBeLessThan(60)
})

test('fits the smallest window', async () => {
  await open('Rules')
  await page.setViewportSize({ width: 960, height: 600 })
  await select().click()
  await page.getByRole('option').first().click()
  await page.getByRole('option').nth(1).click()
  await shot('rules-small')
  const box = (await bar().boundingBox())!
  expect(box.y + box.height).toBeLessThanOrEqual(600)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(960)
})
