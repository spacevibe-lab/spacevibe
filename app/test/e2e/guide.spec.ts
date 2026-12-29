// How Agents Work and the How It Works panels of the built app on a synthetic home (GD1 to GD3).
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { makeFixtureHome, type FixtureHome } from '../fixture'
import { launchApp } from '../launch'
import { writeTypicalLimits } from '../limits-home'
import { addMockMcp } from '../mcp-home'
import { chmodSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

let home: FixtureHome
let app: ElectronApplication
let page: Page

const nav = (label: string) => page.locator('[data-slot="sidebar-menu-button"]').filter({ has: page.getByText(label, { exact: true }) })
const title = () => page.locator('[data-slot="page-title"]')
const tile = (name: string) => page.locator('main').getByRole('button', { name })
const howItWorks = () => page.getByRole('button', { name: 'How It Works' })
const panel = (name: string) => page.getByRole('complementary', { name, exact: true })

test.beforeEach(async () => {
  home = makeFixtureHome()
  app = await launchApp(home.env)
  page = await app.firstWindow()
  await page.setViewportSize({ width: 1280, height: 1024 })
  await expect(page.getByText('Logs scanned just now')).toBeVisible({ timeout: 20_000 })
})
test.afterEach(async () => {
  await app.close()
  home.remove()
})

test('How Agents Work shows the figures of the pages and opens them', async () => {
  // Each figure is read from its own page first, so the two can never drift apart.
  const figures: [string, string, string][] = []
  for (const [label, all, name] of [['Skills', 'All skills', 'Skills'], ['Subagents', 'All subagents', 'Subagents'], ['Rules', 'All rules', 'Rules']]) {
    await nav(label).click()
    const said = await page.getByRole('group', { name: 'Summary' }).getByRole('button', { name: new RegExp(`^${all}: `) }).getAttribute('aria-label')
    figures.push([label, name, /: (\d+)/.exec(said!)![1]])
  }
  await nav('Hooks').click()
  const before = await page.getByRole('group', { name: /^PreToolUse/ }).getByRole('option').count()

  await nav('How Agents Work').click()
  await expect(title()).toHaveText('How Agents Work')
  for (const [, name, count] of figures) await expect(tile(`${name} ${count}`)).toBeVisible()
  await expect(tile(`Hooks before a tool ${before}`)).toBeVisible()
  await tile('Rules').click()
  await expect(title()).toHaveText('Rules')
})

test('How It Works takes the place of the row panel, and Escape gives the focus back', async () => {
  await nav('Rules').click()
  await howItWorks().click()
  await expect(panel('How rules work')).toBeFocused()
  await expect(howItWorks()).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(panel('How rules work')).toHaveCount(0)
  await expect(howItWorks()).toBeFocused()

  await howItWorks().click()
  await page.locator(`[role="option"][data-rule='Bash(git push:*)']`).click()
  await expect(panel('How rules work')).toHaveCount(0)
  await expect(panel('Bash(git push:*)')).toContainText('Claude Code asks you before it runs a command that starts with git push.')
  await panel('Bash(git push:*)').getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('complementary')).toHaveCount(0) // the guide does not come back by itself

  await page.locator(`[role="option"][data-rule='Bash(git push:*)']`).click()
  await howItWorks().click()
  await expect(page.getByRole('complementary')).toHaveCount(1)
  await panel('How rules work').getByRole('button', { name: /^Hooks/ }).click()
  await expect(title()).toHaveText('Hooks')

  await howItWorks().click()
  await expect(panel('How hooks work')).toContainText('The model does not choose it.')
  await panel('How hooks work').getByRole('button', { name: /^Rules/ }).click()
  await expect(title()).toHaveText('Rules')
})

// Each page, what the line under its title says, its panel, and the first page the panel leads to.
const GUIDES: [page: string, purpose: string, panel: string, link: RegExp, opens: string][] = [
  ['Inbox', 'What needs a look on the other pages', 'How the Inbox works', /^MCP servers/, 'MCP servers'],
  ['Hooks', 'Commands an agent runs by itself at set moments', 'How hooks work', /^Rules/, 'Rules'],
  ['Rules', 'What Claude Code may do alone, must ask you about, or may never do', 'How rules work', /^Hooks/, 'Hooks'],
  ['MCP servers', 'Programs and web services that give an agent more tools', 'How MCP servers work', /^Rules/, 'Rules'],
  ['Skills', 'Instructions an agent reads when a task calls for them', 'How skills work', /^Hooks/, 'Hooks'],
  ['Subagents', 'Helpers an agent hands a task to, each with its own context', 'How subagents work', /^Skills/, 'Skills'],
  ['Limits', 'How much of each usage window your agents have left', 'How limits work', /^Usage/, 'Usage'],
  ['Usage', 'What your agents used, with an estimated cost', 'How usage is counted', /^Limits/, 'Limits'],
  ['Activity', 'What your agents are doing now', 'How activity works', /^Usage/, 'Usage'],
  ['Storage', 'Old logs and caches you can move to the Trash', 'How Storage works', /^Skills/, 'Skills'],
  ['Agents', 'The coding agents on this Mac, and which of them SpaceVibe shows', 'How the Agents page works', /^How Agents Work/, 'How Agents Work'],
  ['Settings', 'What SpaceVibe changed, with Undo, and how SpaceVibe itself is set up', 'How changes and Undo work', /^Agents/, 'Agents'],
]
const WITH_ROW_PANEL = ['Skills', 'Subagents', 'MCP servers']
test('every page says what it is for and explains itself', async () => {
  await app.close()
  writeTypicalLimits(home)
  addMockMcp(home)
  app = await launchApp(home.env)
  page = await app.firstWindow()
  await expect(page.getByText('Logs scanned just now')).toBeVisible({ timeout: 20_000 })
  for (const [label, purpose, name, link, opens] of GUIDES) {
    await nav(label).click()
    await expect(page.locator('main h1 + p')).toHaveText(purpose, { timeout: 20_000 })
    await howItWorks().click()
    await expect(panel(name)).toBeFocused()
    if (label === 'Inbox') await expect(panel(name).locator('section, div').filter({ hasText: 'The colours' }).last().getByRole('listitem')).toHaveText(['Hook', 'Rule', 'Skill', 'Subagent'])
    await page.keyboard.press('Escape')
    await expect(howItWorks()).toBeFocused()
    if (WITH_ROW_PANEL.includes(label)) {
      await page.locator('main [role="option"]').first().click()
      await expect(panel(name)).toHaveCount(0)
      await expect(page.getByRole('complementary')).toHaveCount(1)
    }
    await howItWorks().click()
    await expect(page.getByRole('complementary')).toHaveCount(1)
    await panel(name).getByRole('button', { name: link }).click()
    await expect(title()).toHaveText(opens)
  }
})

test('the panel lies over the list in the smallest window, and a click beside it closes it', async () => {
  await page.setViewportSize({ width: 960, height: 600 })
  await nav('Hooks').click()
  await howItWorks().click()
  await expect(panel('How hooks work')).toBeVisible()
  await page.mouse.click(300, 400)
  await expect(panel('How hooks work')).toHaveCount(0)
})

test('How Agents Work says when the core cannot be reached, and leaves the figures out', async () => {
  await app.close()
  const core = join(home.dir, 'dead-core')
  writeFileSync(core, '#!/bin/sh\nexit 1\n')
  chmodSync(core, 0o755)
  app = await launchApp(home.env, { core })
  page = await app.firstWindow()
  await nav('How Agents Work').click()
  await expect(page.locator('main').getByRole('status')).toContainText('The figures may be missing or old.', { timeout: 30_000 })
  await expect(page.getByRole('button', { name: 'Try Again' })).toBeVisible()
  await expect(tile('Skills')).toHaveText('SkillsHow to do one kind of task')
})
