// The Usage page of the built app on a synthetic home (US1): the core's own scan, history and query.
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { makeFixtureHome, type FixtureHome } from '../fixture'
import { failedScanCore } from '../failed-scan-core'
import { fiveAgentsCore } from '../five-agents-core'
import { launchApp } from '../launch'
import { slowScanCore } from '../slow-scan-core'
import { clearLogs, writeClaudeUse, writeCodexUse } from '../usage-home'

const HOUR = 3_600_000
let home: FixtureHome
let app: ElectronApplication
let page: Page

const figure = (name: string | RegExp) => page.getByRole('group', { name: 'Summary' }).getByRole('button', { name })
const row = (key: string) => page.locator(`[data-usage="${key}"]`)

async function open(title = 'Usage', core?: string, before?: () => Promise<void>) {
  app = await launchApp(home.env, { core })
  page = await app.firstWindow()
  await before?.()
  await page.locator('[data-slot="sidebar-menu-button"]').filter({ has: page.getByText('Usage', { exact: true }) }).click()
  await expect(page.locator('main h1')).toHaveText(title)
}

test.beforeEach(() => {
  home = makeFixtureHome()
  clearLogs(home)
  const now = Date.now()
  const work = (name: string) => join(home.dir, 'work', name)
  writeClaudeUse(home, { n: 1, at: now - HOUR, cwd: work('acme'), model: 'claude-opus-5-5', input: 1_000_000, output: 0 })
  writeClaudeUse(home, { n: 2, at: now - 72 * HOUR, cwd: work('acme'), model: 'claude-unreleased-9', input: 500_000, output: 0 })
  writeCodexUse(home, { n: 3, at: now - 20 * 24 * HOUR, cwd: work('docs'), model: 'gpt-6.1-sol', input: 2_000_000, output: 0 })
})
test.afterEach(async () => {
  await app.close()
  home.remove()
})

test('shows cost, tokens and sessions by project, model and day, and never prices a model it does not know', async () => {
  await open()
  await expect(figure(/^Estimated cost: \$[\d.]+, 1 model has no price$/)).toHaveAttribute('aria-pressed', 'true')
  await expect(figure('Tokens: 3.5M')).toBeVisible()
  await expect(figure('Sessions: 3')).toBeVisible()
  await expect(row(join(home.dir, 'work', 'acme'))).toContainText('~/work/acme')
  await expect(row(join(home.dir, 'work', 'acme'))).toContainText('without 500K tokens that have no known price')
  await expect(page.locator('[data-day]')).toHaveCount(30)

  await page.locator('[data-day]').last().hover()
  await expect(page.locator('[data-slot="tooltip-content"]')).toContainText(/Claude Code\$[\d.]+/)
  // Before the history begins nothing is known, so the hint is no $0.
  await page.locator('[data-day]').first().hover()
  await expect(page.locator('[data-slot="tooltip-content"][data-open]')).toContainText('Not known')
  await expect(page.getByRole('list', { name: 'About these figures' })).toContainText('No price is known for claude-unreleased-9')

  await page.getByRole('button', { name: 'Models' }).click()
  await expect(row('claude-unreleased-9')).toContainText('n/a')
  await page.getByRole('textbox', { name: 'Filter models' }).fill('gpt')
  await expect(page.locator('[data-usage]')).toHaveCount(1)

  await page.getByRole('button', { name: 'Days', exact: true }).click()
  await expect(page.locator('[data-usage]')).toHaveCount(3)
  await page.getByRole('button', { name: '7 days' }).click()
  await expect(page.locator('[data-usage]')).toHaveCount(2)
  await expect(figure('Sessions: 2')).toBeVisible()
})

test('lists the app that ran the agents, by its name in the log or its worktree folder', async () => {
  const at = Date.now() - 2 * HOUR
  const use = { at, model: 'claude-opus-5-5', output: 0 }
  writeClaudeUse(home, { ...use, n: 11, cwd: join(home.dir, 'work', 'acme'), input: 300_000, client: 'claude-desktop' })
  writeClaudeUse(home, { ...use, n: 12, cwd: join(home.dir, 'conductor', 'workspaces', 'acme', 'oslo'), input: 200_000, client: 'cli' })
  writeClaudeUse(home, { ...use, n: 13, cwd: join(home.dir, 'work', 'acme'), input: 100_000, client: 'cli' })
  writeCodexUse(home, { at, model: 'gpt-6.1-sol', output: 0, n: 14, cwd: join(home.dir, 'work', 'docs'), input: 100_000, client: 'gui' })
  await open()
  await page.getByRole('button', { name: 'ADEs' }).click()
  await expect(page.getByRole('table', { name: 'Usage by ADE' })).toBeVisible()
  await expect(page.locator('[data-usage]')).toHaveCount(5)
  await expect(row('claude')).toContainText('Claude desktop')
  await expect(row('conductor')).toContainText('Conductor')
  await expect(row('command-line')).toContainText('100,000 tokens, 1 session')
  await expect(row('log:gui')).toContainText('The name its logs give')
  await expect(row('')).toContainText('Unknown')
  await expect(page.getByRole('list', { name: 'About these figures' })).toContainText('An ADE is known by')
  await page.getByRole('textbox', { name: 'Filter ADEs' }).fill('conductor')
  await expect(page.locator('[data-usage]')).toHaveCount(1)
})

test('says how fast each agent was in an ADE, and only where enough replies were timed', async () => {
  const at = Date.now() - 2 * HOUR
  for (let n = 20; n < 30; n++) {
    const use = { at: at + n * 1000, input: 1000, output: 1000, n }
    writeClaudeUse(home, { ...use, model: 'claude-opus-5-5', cwd: join(home.dir, 'work', 'acme'), client: 't3-code', time: { wait: 3000, took: 10_000, start: 1500 } })
    writeCodexUse(home, { ...use, model: 'gpt-6.1-sol', cwd: join(home.dir, 'work', 'docs'), client: 'T3 Code', time: { wait: 2000, took: 20_000, start: 300 } })
  }
  writeClaudeUse(home, { at, input: 1000, output: 1000, n: 31, model: 'claude-opus-5-5', cwd: join(home.dir, 'work', 'acme'), client: 'cli', time: { wait: 3000, took: 10_000, start: 1500 } })
  await open()
  await page.getByRole('button', { name: 'ADEs' }).click()
  await expect(page.getByRole('columnheader')).toHaveText([/^ADE/, /^Est. cost/, 'Tokens', 'Agents', 'Latency', 'Tok/s', 'Start', 'Last used'])
  await expect(row('t3').locator('[data-ade-mark]')).toBeVisible()
  const agents = await row('t3').locator('[data-agent]').evaluateAll((all) => all.map((e) => e.getAttribute('data-agent')))
  const figures = (key: string, timing: string) => row(key).locator(`[data-timing="${timing}"] > span`)
  const claude = agents.indexOf('claude')
  const codex = agents.indexOf('codex')
  await expect(figures('t3', 'latency').nth(claude)).toContainText('~3.0s')
  await expect(figures('t3', 'latency').nth(codex)).toContainText('measured by Codex')
  await expect(figures('t3', 'latency').nth(codex)).not.toContainText('~')
  await expect(figures('t3', 'rate').nth(claude)).toContainText('~100')
  await expect(figures('t3', 'rate').nth(codex)).toContainText('~50')
  await expect(figures('t3', 'start').nth(claude)).toContainText('~1.5s')
  await expect(figures('command-line', 'latency')).toContainText('only 1 reply timed, too few to say')
})

test('keeps the history when the logs are gone', async () => {
  await open()
  await expect(figure('Tokens: 3.5M')).toBeVisible()
  await app.close()
  clearLogs(home)
  await open()
  await expect(figure('Tokens: 3.5M')).toBeVisible()
})

test('keeps one column however many agents there are, and names the rest in the hint of "+N"', async () => {
  const core = join(home.dir, 'five-agents-core')
  writeFileSync(core, fiveAgentsCore)
  chmodSync(core, 0o755)
  await open('Usage', core)
  await page.setViewportSize({ width: 1280, height: 1024 })
  const first = page.locator('[data-usage]').first()
  await expect(page.getByRole('columnheader')).toHaveText([/^Project/, /^Est. cost/, 'Agents', 'Tokens', 'Last used'])
  await expect(first.locator('[data-agent]:visible')).toHaveCount(3)
  expect(await first.locator('[data-agent]').evaluateAll((all) => all.map((e) => e.getAttribute('data-agent')))).toEqual(['claude', 'codex', 'opencode'])
  await first.getByText('+2', { exact: true }).hover()
  const hint = page.locator('[data-slot="tooltip-content"][data-open]')
  await expect(hint).toContainText(/Cursor CLI\$/)
  await expect(hint).toContainText(/Qwen Code\$/)
  await expect(hint).toContainText('No price1K tokens')
  await page.setViewportSize({ width: 960, height: 600 })
  await expect(first.locator('[data-agent]:visible')).toHaveCount(2)
  await expect(first.getByText('+3', { exact: true })).toBeVisible()
})

test('says how far the first read is, then shows the figures', async () => {
  const [core, go] = [join(home.dir, 'slow-scan-core'), join(home.dir, 'go')]
  writeFileSync(core, slowScanCore(go))
  chmodSync(core, 0o755)
  await open('Reading the session logs…', core)
  const bar = page.getByRole('progressbar', { name: 'Logs read' })
  await expect(bar).toHaveAttribute('aria-valuetext', '340 of 1,610 logs')
  await expect(bar).toContainText('340 of 1,610 logs')
  writeFileSync(go, '')
  await expect(figure('Tokens: 3.5M')).toBeVisible()
})

test('shows no figure when the history is empty', async () => {
  clearLogs(home)
  await open('No usage yet')
  await expect(page.locator('main')).not.toContainText('$0')
})

test('says that a broken history cannot be read, leaves it alone, and reads it again when it is repaired', async () => {
  const ledger = join(home.dir, '.spacevibe', 'token-ledger.json')
  writeFileSync(ledger, '{"broken')
  const [core, scanFailed] = [join(home.dir, 'failed-scan-core'), join(home.dir, 'scan-failed')]
  writeFileSync(core, failedScanCore(scanFailed))
  chmodSync(core, 0o755)
  // The app scans after it has read the logs, and the page scans too when it opens before that. A scan that runs after the
  // repair would mend the page before the click, so the page opens once the app's one scan has failed.
  await open('Usage could not be read', core, () => expect.poll(() => existsSync(scanFailed)).toBe(true))
  await expect(page.locator('main')).toContainText('token-ledger.json')
  expect(readFileSync(ledger, 'utf8')).toBe('{"broken')
  writeFileSync(ledger, '{"v":1,"scannedAt":0,"logs":{}}')
  await page.getByRole('button', { name: 'Try Again' }).click()
  await expect(figure('Tokens: 3.5M')).toBeVisible()
})
