// What code running in the page cannot do, should any get there: read a file, reach another part of the app, open a link
// or leave the page. And the app asks nothing of the network, not even for a spelling dictionary (S-R5).
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { makeFixtureHome, type FixtureHome } from '../fixture'
import { launchApp } from '../launch'

let home: FixtureHome
let app: ElectronApplication
let page: Page
let netLog: string

test.beforeEach(async () => {
  home = makeFixtureHome()
  netLog = join(home.dir, 'net-log.json')
  app = await launchApp(home.env, { args: [`--log-net-log=${netLog}`] })
  page = await app.firstWindow()
  await expect(page.locator('main[data-core]')).toHaveAttribute('data-core', 'ready', { timeout: 20_000 })
})
test.afterEach(async () => {
  await app.close()
  home.remove()
})

// The text the page gets for an address, or null when it is refused.
const read = (url: string) => page.evaluate((url) => fetch(url).then((r) => (r.ok ? r.text() : null), () => null), url)

test('the page reads its own files and no other', async () => {
  expect(await read(new URL('index.html', page.url()).href)).toContain('<div id="root">')

  expect(await read(pathToFileURL(join(home.dir, '.claude', 'settings.json')).href)).toBeNull()
  // The folder beside the page's holds the main process's code.
  for (const path of ['../main/index.js', '%2e%2e/main/index.js', '..%2fmain%2findex.js', '%2e%2e%2fmain%2findex.js', '..%5cmain%5cindex.js', '%00', '%zz', '', 'assets', 'missing.js']) {
    expect(await read(`app://ui/${path}`), path).toBeNull()
  }
  expect(await read('app://other/index.html')).toBeNull()
})

test('the page opens no window, no link and no other address', async () => {
  await app.evaluate(({ shell }) => {
    const opened: string[] = []
    ;(globalThis as { opened?: string[] }).opened = opened
    shell.openExternal = async (url) => void opened.push(url)
  })
  const url = page.url()
  for (const target of ['https://example.com/?d=secret', 'mailto:a@example.com', url]) {
    expect(await page.evaluate((target) => window.open(target) === null, target), target).toBe(true)
  }
  for (const target of ['https://example.com/', pathToFileURL(join(home.dir, '.claude', 'settings.json')).href]) {
    await page.evaluate((target) => {
      const a = document.createElement('a')
      a.href = target
      document.body.append(a)
      a.click()
      a.remove()
    }, target)
  }
  await page.waitForTimeout(300)
  expect(page.url()).toBe(url)
  expect(app.windows()).toHaveLength(1)
  expect(await app.evaluate(() => (globalThis as { opened?: string[] }).opened)).toEqual([])
})

test('the page holds no permission', async () => {
  const states = await page.evaluate(() =>
    Promise.all(['camera', 'microphone', 'geolocation', 'notifications'].map((name) => navigator.permissions.query({ name: name as PermissionName }).then((p) => p.state))),
  )
  expect(states).not.toContain('granted')
})

test('the app sends no request', async () => {
  await page.waitForTimeout(3_000) // Chromium asked for the dictionary within a second of the start
  await app.close() // ends the log
  const log = JSON.parse(readFileSync(netLog, 'utf8')) as { events: { params?: { url?: string } }[] }
  expect(log.events.length).toBeGreaterThan(0)
  const asked = log.events.flatMap((e) => e.params?.url ?? []).filter((url) => /^(https?|wss?):/.test(url))
  expect([...new Set(asked)]).toEqual([])
})
