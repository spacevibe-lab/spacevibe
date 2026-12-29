// SpaceVibe opened on a Mac with no agent it can read.
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { addProgram, makeFixtureHome, type FixtureHome } from '../fixture'
import { noAgentHome } from '../inbox-home'
import { launchApp } from '../launch'

let home: FixtureHome
let app: ElectronApplication
let page: Page

const goTo = (label: string) => page.locator('[data-slot="sidebar-menu-button"]').filter({ has: page.getByText(label, { exact: true }) }).click()
const title = () => page.locator('main h1')
const line = (agent: string) => page.getByRole('list', { name: 'Agents to start with' }).getByRole('listitem', { name: agent })
const comeBack = () => page.evaluate(() => window.dispatchEvent(new Event('focus')))
const NONE = 'SpaceVibe found no agent to show yet'

async function open() {
  app = await launchApp(home.env)
  page = await app.firstWindow()
  await page.setViewportSize({ width: 1280, height: 1024 })
}

test.beforeEach(() => {
  home = makeFixtureHome()
  noAgentHome(home)
})
test.afterEach(async () => {
  await app.close()
  home.remove()
})

test('every page says that no agent was found and how to get one', async () => {
  await open()
  for (const name of ['Inbox', 'Hooks', 'Rules', 'MCP servers', 'Skills', 'Subagents', 'Limits', 'Usage', 'Activity', 'Storage']) {
    await goTo(name)
    await expect(title(), name).toHaveText(NONE)
  }
  await expect(page.getByText('Nothing needs you')).toHaveCount(0)
  await expect(line('Claude Code')).toContainText('Not found')
  await expect(line('Codex')).toContainText('Not found')
  await expect(page.locator('main')).toContainText('the settings in ~/.claude and ~/.codex')
  // The machine's clipboard stays the person's own: the copy event is sent by hand and its text kept.
  await page.evaluate(() => {
    document.execCommand = () => {
      const clipboardData = new DataTransfer()
      document.dispatchEvent(new ClipboardEvent('copy', { clipboardData }))
      ;(window as unknown as { copied: string }).copied = clipboardData.getData('text/plain')
      return true
    }
  })
  await page.getByRole('button', { name: 'Copy the command for Claude Code' }).click()
  await expect(page.locator('[data-sonner-toast]')).toContainText('Command copied')
  expect(await page.evaluate(() => (window as unknown as { copied: string }).copied)).toBe('curl -fsSL https://claude.ai/install.sh | bash')
  await page.getByRole('button', { name: 'Look Again' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Last looked at' })).toBeVisible()
  await page.getByRole('main').getByRole('button', { name: 'How Agents Work' }).click()
  await expect(title()).toHaveText('What happens when you give an agent a task')
  await goTo('Agents')
  await expect(title()).toHaveText('Agents')
  await goTo('Settings')
  await expect(title()).toHaveText('Settings')
})

test('follows an agent from installed to its first settings when the window comes back', async () => {
  await open()
  await expect(title()).toHaveText(NONE)
  addProgram(home.dir, 'claude')
  addProgram(home.dir, 'opencode')
  await comeBack()
  await expect(title()).toHaveText('Claude Code has nothing to show yet')
  await expect(line('Claude Code').locator('code')).toHaveText('claude')
  await expect(line('Codex')).toContainText('Not found')
  await expect(page.locator('main')).toContainText('OpenCode is on this Mac too')
  mkdirSync(join(home.dir, '.claude'))
  await comeBack()
  await expect(title()).toHaveText('Inbox')
  await expect(page.getByText('The logs hold no session')).toBeVisible()
})

test('shows the pages while a .claude.json is left without its folder', async () => {
  delete home.env.CLAUDE_CONFIG_DIR // with it the file is inside the folder
  writeFileSync(join(home.dir, '.claude.json'), JSON.stringify({ mcpServers: { left: { command: 'npx', args: ['left-server'] } } }))
  await open()
  await goTo('MCP servers')
  await expect(page.getByRole('option')).toHaveCount(1)
})

test('does not say that an agent is missing where it could not look', async () => {
  mkdirSync(join(home.dir, '.nvm', 'versions'), { recursive: true })
  writeFileSync(join(home.dir, '.nvm', 'versions', 'node'), '') // no folder, so it cannot be listed
  await open()
  await expect(line('Codex')).toContainText('not every folder could be read')
  await expect(page.getByRole('list', { name: 'Could not be read' })).toContainText('~/.nvm/versions/node')
})

test('does not stand in front of what an agent has, on or off', async () => {
  mkdirSync(join(home.dir, '.codex'))
  mkdirSync(join(home.dir, '.spacevibe'), { recursive: true })
  writeFileSync(join(home.dir, '.spacevibe', 'clis-off.json'), '{"version":1,"off":["codex"]}\n')
  await open()
  await expect(title()).toHaveText('Inbox')
})
