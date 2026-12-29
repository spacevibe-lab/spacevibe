// Compares the speed of two built copies of SpaceVibe on one large synthetic home and fails when the second is slower.
// Run it through scripts/speed.sh, which builds both. How to read and change it: docs/operations/speed.md.
//
//   node scripts/speed/compare.mjs <base tree> <head tree>
//
// Exit code: 0 not slower, 1 slower, 2 a step could not be measured.
//
// The two versions take turns on the same machine, so a slow machine slows both. A step's time is its fastest run: other
// work on the machine can only add time. A step that looks slower is measured again before it counts.
import { spawn } from 'node:child_process'
import { appendFileSync, cpSync, existsSync, mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { writeHeavyHome } from './heavy-home.mjs'

const ROUNDS = 3
const EXTRA_ROUNDS = 2 // at most, while a step looks slower
const PASSES = 3 // through all pages, in each run of the app
const CORE_RUNS = 2 // in each round
const MAX_RATIO = 1.25 // of the fastest runs
const MAX_MEDIAN_RATIO = 1.12 // of the usual runs: one lucky run of the base alone is no slowdown
const SLACK_MS = 5 // a smaller difference is noise, and nobody feels it
const CALL_TIMEOUT_MS = 180_000

// `times` samples of `calls` calls each: a call of a few milliseconds is too short to compare alone.
// In the order the app asks for them: the first scans read every log, the later ones only look for changes.
const CORE_STEPS = [
  ['Core: lists, before a scan', 'loadout.rows'],
  ['Core: Activity, first read', 'activity.read'],
  ['Core: Activity, next read', 'activity.read', {}, 5],
  ['Core: skill and hook use, first scan', 'usage.scan'],
  ['Core: tokens, first scan', 'tokens.scan'],
  ['Core: skill and hook use, next scan', 'usage.scan', {}, 3],
  ['Core: tokens, next scan', 'tokens.scan', {}, 3],
  ['Core: Usage page, 30 days', 'tokens.query', { days: 30, timeZone: 'UTC' }, 5],
  ['Core: lists, after a scan', 'loadout.rows', {}, 5],
  ['Core: rules, 20 reads', 'rules.snapshot', { scope: 'global' }, 3, 20],
  ['Core: MCP servers, 20 reads', 'mcp.rows', {}, 3, 20],
  ['Core: Storage', 'clean.scan', {}, 2],
]
const PAGES = ['Skills', 'Subagents', 'Hooks', 'Rules', 'MCP servers', 'Limits', 'Usage', 'Activity', 'Storage', 'Agents', 'Settings', 'Inbox']
// The text keeps most rows of the list, so that drawing them is part of the step.
const LIST_PAGES = [['Skills', 'Filter skills', 'skil'], ['Hooks', 'Filter hooks', 'hook'], ['Rules', 'Filter rules', 'tool']]

const [baseTree, headTree] = process.argv.slice(2).map((path) => resolve(path))
if (!headTree) {
  console.error('usage: node scripts/speed/compare.mjs <base tree> <head tree>')
  process.exit(2)
}

const work = realpathSync(mkdtempSync(join(tmpdir(), 'winch-speed-')))
const home = join(work, 'home')
const state = join(home, '.spacevibe')
const freshState = join(work, 'fresh-state')
const env = {
  PATH: process.env.PATH,
  HOME: home,
  CLAUDE_CONFIG_DIR: join(home, '.claude'),
  CODEX_HOME: join(home, '.codex'),
  SPACEVIBE_HOME: state,
  SPACEVIBE_TEST: '1', // the core refuses the real home (S-R1)
  SPACEVIBE_PROC_FIXTURE: join(state, 'activity-proc.json'),
}

// One driver for both versions: Playwright refuses to be loaded twice.
const { _electron: electron } = createRequire(join(headTree, 'app', 'package.json'))('@playwright/test')
const coreOf = (tree) => join(tree, '.build', 'winch-core', 'winch')

async function measureCore(tree, record, attempt) {
  const child = spawn(coreOf(tree), ['rpc'], { env, stdio: ['pipe', 'pipe', 'ignore'] })
  const waiting = new Map()
  let dead = null
  const failAll = (error) => {
    dead ??= error
    waiting.forEach(({ reject }) => reject(dead))
  }
  child.on('error', failAll)
  child.on('exit', () => failAll(new Error('the core stopped')))
  child.stdin.on('error', failAll)
  let rest = ''
  child.stdout.setEncoding('utf8').on('data', (chunk) => {
    const lines = (rest + chunk).split('\n')
    rest = lines.pop()
    for (const line of lines) {
      const { id, error, result } = JSON.parse(line)
      const call = waiting.get(id)
      if (!call) continue // a progress notification
      waiting.delete(id)
      if (error) call.reject(new Error(error.message))
      else call.resolve(result)
    }
  })
  let id = 0
  const call = (method, params = {}) => {
    if (dead) return Promise.reject(dead)
    const answer = new Promise((resolve, reject) => waiting.set(++id, { resolve, reject }))
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`)
    return within(CALL_TIMEOUT_MS, answer)
  }
  try {
    await call('initialize', { protocolVersion: 1, client: { name: 'speed', version: '1' } })
    for (const [step, method, params, times = 1, calls = 1] of CORE_STEPS) {
      await attempt(step, async () => {
        for (let i = 0; i < times; i++) {
          const start = performance.now()
          for (let n = 0; n < calls; n++) await call(method, params)
          record(step, performance.now() - start)
        }
      })
    }
  } finally {
    child.kill()
  }
}

// What the page itself has to do for one action: the time its main thread was busy, not how long the action took.
async function measureApp(tree, record, attempt) {
  const display = Object.fromEntries(['DISPLAY', 'XAUTHORITY'].filter((key) => process.env[key]).map((key) => [key, process.env[key]]))
  const app = await electron.launch({
    executablePath: createRequire(join(tree, 'app', 'package.json'))('electron'),
    args: ['-r', join(tree, 'app', 'test', 'headless.cjs'), join(tree, 'app', 'out', 'main', 'index.js'), '-ApplePersistenceIgnoreState', 'YES'],
    env: { ...display, ...env, SPACEVIBE_CORE_BINARY: coreOf(tree), WINCH_HEADLESS: '1', WINCH_USER_DATA: join(work, 'user-data') },
  })
  try {
    const page = await app.firstWindow()
    page.setDefaultTimeout(15_000)
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Performance.enable')
    const busy = async () => (await cdp.send('Performance.getMetrics')).metrics.find(({ name }) => name === 'TaskDuration').value * 1000
    // A page goes on working after the click returns; that work must not count for the next step.
    const settled = async () => {
      // An open page shows one of these until its data is there. A page with an error is quick, but it is not that page.
      await page.getByText(/^(Reading|Measuring) .*…$/).first().waitFor({ state: 'hidden', timeout: CALL_TIMEOUT_MS })
      if (await page.getByText(/ could not be (read|measured)$/).count()) throw new Error('the page shows an error')
      let last = await busy()
      for (let quiet = 0, waited = 0; quiet < 3 && waited < 5000; waited += 50) {
        await page.waitForTimeout(50)
        const now = await busy()
        quiet = now - last < 2 ? quiet + 1 : 0
        last = now
      }
      return last
    }
    const measure = async (step, act) => {
      const before = await settled()
      await act()
      record(step, (await settled()) - before)
    }
    const open = (name) => page.locator('[data-slot="sidebar-menu-button"]').filter({ has: page.getByText(name, { exact: true }) }).click()

    await page.getByText(/^Logs scanned/).waitFor({ timeout: 60_000 })
    for (let pass = 0; pass < PASSES; pass++) {
      for (const name of PAGES) await attempt(`Page: open ${name}`, () => measure(`Page: open ${name}`, () => open(name)))
      for (const [name, filter, text] of LIST_PAGES) {
        await attempt(`Page: ${name}, five arrow keys`, async () => {
          await open(name)
          await page.getByRole('option').nth(3).click({ position: { x: 40, y: 20 } })
          await measure(`Page: ${name}, five arrow keys`, async () => {
            for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowDown', { delay: 20 })
          })
          await page.keyboard.press('Escape')
        })
        await attempt(`Page: ${name}, four letters in the filter`, async () => {
          const box = page.getByRole('textbox', { name: filter })
          await measure(`Page: ${name}, four letters in the filter`, () => box.pressSequentially(text, { delay: 20 }))
          await box.fill('')
        })
      }
    }
  } finally {
    await app.close()
  }
}

function within(ms, promise) {
  let timer
  const late = new Promise((_, reject) => (timer = setTimeout(() => reject(new Error(`no answer in ${ms / 1000} s`)), ms)))
  return Promise.race([promise, late]).finally(() => clearTimeout(timer))
}

const versions = [baseTree, headTree].map((tree) => ({ tree, times: new Map(), failed: new Set() }))

async function runRound(round) {
  // The order changes each round, so neither version always runs first.
  for (const { tree, times, failed } of round % 2 ? [...versions].reverse() : versions) {
    const record = (step, ms) => times.set(step, [...(times.get(step) ?? []), ms])
    // One step that fails must not hide the others.
    const attempt = async (step, run) => {
      try {
        await run()
      } catch (error) {
        failed.add(step)
        console.error(`${tree === baseTree ? 'before' : 'after'}: ${step}: ${String(error.message).split('\n')[0]}`)
      }
    }
    for (let i = 0; i < CORE_RUNS; i++) {
      rmSync(state, { recursive: true, force: true }) // no scan caches: the first scan of each run reads every log
      cpSync(freshState, state, { recursive: true, preserveTimestamps: true })
      await measureCore(tree, record, attempt)
    }
    await attempt('the app', () => measureApp(tree, record, attempt)) // starts on the caches that this version's core just wrote
  }
  console.error(`round ${round + 1} done`)
}

const fastest = (times) => Math.min(...times)
const median = (times) => [...times].sort((a, b) => a - b)[Math.floor(times.length / 2)]

function compare() {
  const steps = [
    ...CORE_STEPS.map(([step]) => step),
    ...PAGES.map((name) => `Page: open ${name}`),
    ...LIST_PAGES.flatMap(([name]) => [`Page: ${name}, five arrow keys`, `Page: ${name}, four letters in the filter`]),
  ]
  const slower = (before, after) =>
    fastest(after) > fastest(before) * MAX_RATIO && fastest(after) - fastest(before) > SLACK_MS && median(after) > median(before) * MAX_MEDIAN_RATIO
  return steps.map((step) => {
    const [before, after] = versions.map(({ times }) => times.get(step))
    let result = ''
    if (!after || versions[1].failed.has(step)) result = 'not measured'
    else if (!before) result = 'new'
    else if (slower(before, after)) result = 'SLOWER'
    else if (slower(after, before)) result = 'faster'
    return { step, before: before && fastest(before), after: after && fastest(after), result }
  })
}

function report(rows) {
  const ms = (value) => (value === undefined ? '-' : value.toFixed(value < 100 ? 1 : 0))
  const change = ({ before, after }) => (before === undefined || after === undefined ? '-' : `${after >= before ? '+' : ''}${Math.round((after / before - 1) * 100)}%`)
  const table = [
    '| Step | Before, ms | After, ms | Change | |',
    '| --- | ---: | ---: | ---: | --- |',
    ...rows.map((row) => `| ${row.step} | ${ms(row.before)} | ${ms(row.after)} | ${change(row)} | ${row.result} |`),
  ].join('\n')
  console.log(table)
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Speed\n\n${table}\n`)
  const annotate = process.env.GITHUB_ACTIONS ? '::error::' : ''
  for (const row of rows) {
    if (row.result === 'SLOWER') console.log(`${annotate}${row.step}: ${ms(row.before)} ms before, ${ms(row.after)} ms with this change (${change(row)}).`)
    if (row.result === 'not measured') console.log(`${annotate}${row.step}: could not be measured. If the page changed on purpose, update scripts/speed/compare.mjs.`)
  }
}

try {
  for (const tree of [baseTree, headTree]) {
    for (const file of [coreOf(tree), join(tree, 'app', 'out', 'main', 'index.js')]) if (!existsSync(file)) throw new Error(`Not built: ${file}. Use scripts/speed.sh.`)
  }
  console.error('writing the synthetic home')
  writeHeavyHome(home)
  cpSync(state, freshState, { recursive: true, preserveTimestamps: true })
  const looksSlower = () => compare().some(({ result }) => result === 'SLOWER')
  for (let round = 0; round < ROUNDS || (round < ROUNDS + EXTRA_ROUNDS && looksSlower()); round++) {
    await runRound(round)
    if (versions[1].failed.size > 0) break // more rounds cannot make this green
  }
  const rows = compare()
  report(rows)
  process.exitCode = rows.some(({ result }) => result === 'not measured') ? 2 : rows.some(({ result }) => result === 'SLOWER') ? 1 : 0
} catch (error) {
  console.error(error)
  process.exitCode = 2
} finally {
  rmSync(work, { recursive: true, force: true, maxRetries: 5 })
}
