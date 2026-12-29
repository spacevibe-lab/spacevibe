// A core that stops answering: the app says so, a restart answers the read that waited, and a write is never sent again.
import { chmodSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { CoreConnection } from '../../src/main/core/connection'
import type { CoreWait } from '../../src/shared/methods'
import { makeFixtureHome, type FixtureHome } from '../fixture'
import { stuckCore } from '../stuck-core'

const SECOND = 40
let home: FixtureHome
let conn: CoreConnection
let said: CoreWait[]
const stuck = () => join(home.dir, 'stuck')

function connect(source: string) {
  const binary = join(home.dir, 'test-core')
  writeFileSync(binary, source)
  chmodSync(binary, 0o755)
  const heard: CoreWait[] = (said = []) // a closed connection of an earlier test can still speak
  conn = new CoreConnection({ binary, env: home.env, client: { name: 'winch-test', version: '0' }, secondMs: SECOND })
  conn.on('wait', (wait: CoreWait) => heard.push(wait))
}

beforeEach(() => {
  home = makeFixtureHome()
})
afterEach(() => {
  conn.close()
  home.remove()
})

it('says that a stuck core is waited for, and a restart answers the read', async () => {
  connect(stuckCore(stuck()))
  await conn.call('clis.registry')
  expect(said).toEqual([])
  writeFileSync(stuck(), '')
  const read = conn.call('clis.registry')
  await vi.waitFor(() => expect(said).toEqual([{ waiting: true, change: false }]), { timeout: 5000 })
  rmSync(stuck())
  conn.restart()
  expect(((await read) as { clis: unknown[] }).clis.length).toBeGreaterThan(0)
  expect(conn.wait).toEqual({ waiting: false, change: false })
})

it('says when a write is among what waits, and never sends it again', async () => {
  connect(stuckCore(stuck()))
  await conn.call('clis.registry')
  writeFileSync(stuck(), '')
  const write = conn.call('clis.setOn', { cli: 'codex', on: false }).catch((failure: unknown) => failure)
  await vi.waitFor(() => expect(said).toEqual([{ waiting: true, change: true }]), { timeout: 5000 })
  rmSync(stuck())
  conn.restart()
  expect(await write).toMatchObject({ code: -32000, message: expect.stringContaining('may or may not have happened. Look at Changes') })
  expect(await conn.call('clis.registry')).toMatchObject({ off: [] })
})

// Answers everything but `method`, whose request it keeps, so the core is alive and only that request waits.
const keeping = (method: string) => `#!${process.execPath}
require('node:readline').createInterface({ input: process.stdin }).on('line', (line) => {
  const { id, method } = JSON.parse(line)
  if (method !== ${JSON.stringify(method)}) process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result: {} }) + '\\n')
})
`

it('leaves a long scan alone while the core answers, and names a short read that does not end', async () => {
  connect(keeping('usage.scan'))
  void conn.call('usage.scan').catch(() => undefined)
  await new Promise((done) => setTimeout(done, 30 * SECOND))
  expect(said).toEqual([])
  conn.close()
  connect(keeping('limits.read'))
  void conn.call('limits.read').catch(() => undefined)
  await vi.waitFor(() => expect(said).toEqual([{ waiting: true, change: false }]), { timeout: 5000 })
})

it('sends a subscription again after a restart, but not that of a page that is closed', async () => {
  const log = join(home.dir, 'log')
  const logged = () => readFileSync(log, 'utf8').trim().split('\n')
  // Writes down each method, and keeps an unsubscribe while the file `stuck` exists.
  connect(`#!${process.execPath}
const fs = require('node:fs')
require('node:readline').createInterface({ input: process.stdin }).on('line', (line) => {
  const { id, method } = JSON.parse(line)
  fs.appendFileSync(${JSON.stringify(log)}, method + '\\n')
  if (method.startsWith('activity.') && fs.existsSync(${JSON.stringify(stuck())})) return
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result: {} }) + '\\n')
})
`)
  writeFileSync(stuck(), '')
  const subscribed = conn.call('activity.subscribe')
  await vi.waitFor(() => expect(said).toEqual([{ waiting: true, change: false }]), { timeout: 5000 })
  rmSync(stuck())
  conn.restart()
  await subscribed
  writeFileSync(stuck(), '')
  const closed = conn.call('activity.unsubscribe')
  await vi.waitFor(() => expect(logged().at(-1)).toBe('activity.unsubscribe'))
  rmSync(stuck())
  writeFileSync(log, '')
  conn.restart()
  await closed
  await conn.call('clis.registry')
  expect(logged()).toEqual(['initialize', 'clis.registry'])
})

it('lets go of the subscription on a new core when the page closed before it was answered', async () => {
  const log = join(home.dir, 'log')
  const methods = () => readFileSync(log, 'utf8').trim().split('\n')
  // Writes down each method and holds the answer to a subscribe while the file `stuck` exists.
  connect(`#!${process.execPath}
const fs = require('node:fs')
require('node:readline').createInterface({ input: process.stdin }).on('line', (line) => {
  const { id, method } = JSON.parse(line)
  fs.appendFileSync(${JSON.stringify(log)}, method + '\\n')
  const answer = () => {
    if (method === 'activity.subscribe' && fs.existsSync(${JSON.stringify(stuck())})) return setTimeout(answer, 10)
    process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result: {} }) + '\\n')
  }
  answer()
})
`)
  await conn.call('activity.subscribe')
  writeFileSync(stuck(), '')
  writeFileSync(log, '')
  conn.restart()
  await vi.waitFor(() => expect(methods()).toEqual(['initialize', 'activity.subscribe']))
  const closed = conn.call('activity.unsubscribe') // waits its turn behind the subscribe
  rmSync(stuck())
  await closed
  expect(methods()).toEqual(['initialize', 'activity.subscribe', 'activity.unsubscribe'])
  writeFileSync(log, '')
  conn.restart()
  await conn.call('clis.registry')
  expect(methods()).toEqual(['initialize', 'clis.registry'])
})
