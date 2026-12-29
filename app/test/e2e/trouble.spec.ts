// What the built app says when its core stops answering and when files cannot be used, and the way out it offers.
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { chmodSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { makeFixtureHome, type FixtureHome } from '../fixture'
import { launchApp } from '../launch'
import { projectSettings } from '../rules-home'
import { stuckCore } from '../stuck-core'

let home: FixtureHome
let app: ElectronApplication
let page: Page

const goTo = (label: string) => page.locator('[data-slot="sidebar-menu-button"]').filter({ has: page.getByText(label, { exact: true }) }).click()
const problems = () => page.getByRole('list', { name: 'Could not be read' })
const bar = () => page.locator('[data-slot="core-waiting"]')

async function open(core?: string) {
  app = await launchApp(home.env, core ? { core } : {})
  page = await app.firstWindow()
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(page.getByText('Logs scanned just now')).toBeVisible({ timeout: 20_000 })
}

test.beforeEach(() => {
  home = makeFixtureHome()
})
test.afterEach(async () => {
  await app.close()
  home.remove()
})

test('says that the core does not answer, and Restart Core brings the page back', async () => {
  const stuck = join(home.dir, 'stuck')
  const core = join(home.dir, 'stuck-core')
  writeFileSync(core, stuckCore(stuck))
  chmodSync(core, 0o755)
  await open(core)
  await expect(bar()).toBeEmpty()
  writeFileSync(stuck, '')
  await goTo('Limits')
  await expect(page.locator('main h1')).toHaveText('Reading limits…')
  await expect(bar()).toContainText('SpaceVibe is still waiting for its core.', { timeout: 20_000 })
  await expect(bar()).toContainText('You can keep waiting, or restart it.')
  rmSync(stuck)
  await page.getByRole('button', { name: 'Restart Core' }).click()
  await expect(page.locator('main h1')).toHaveText('Limits')
  await expect(bar()).toBeEmpty()
})

test('names a broken file once, with the line, and shows it in Finder', async () => {
  const settings = join(home.dir, '.claude', 'settings.json')
  writeFileSync(settings, '{\n  "hooks": {},\n  "model": "opus"\n  "permissions": {}\n}\n')
  await open()
  await app.evaluate(({ shell }) => {
    const seen = ((globalThis as Record<string, unknown>).shown = [] as string[])
    shell.showItemInFolder = (path: string) => void seen.push(path)
  })
  for (const label of ['Inbox', 'Hooks', 'Skills', 'Rules']) {
    await goTo(label)
    await expect(problems().getByText('~/.claude/settings.json is not valid JSON: the mistake is at line 4, column 3, or just before')).toHaveCount(1)
  }
  await page.getByRole('button', { name: 'Show ~/.claude/settings.json in Finder' }).click()
  await expect.poll(() => app.evaluate(() => (globalThis as Record<string, unknown>).shown)).toEqual([settings])
})

test('says once that projects are closed to it', async () => {
  const closed = ['spacevibe-bench', 'spacevibe-api'].map((name) => join(projectSettings(home, name), '..'))
  for (const dir of closed) chmodSync(dir, 0o000)
  try {
    await open()
    await expect(problems().getByText('SpaceVibe has no permission to read 2 places')).toBeVisible()
    await expect(problems().getByRole('button', { name: /^Show .*spacevibe-(bench|api)\/\.claude in Finder$/ })).toHaveCount(2)
  } finally {
    for (const dir of closed) chmodSync(dir, 0o755)
  }
})
