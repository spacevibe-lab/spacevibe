// A core that stops answering: the app says so, a restart answers the read that waited, and a write is never sent again.
import { chmodSync, rmSync, writeFileSync } from 'node:fs'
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
  said = []
  conn = new CoreConnection({ binary, env: home.env, client: { name: 'winch-test', version: '0' }, secondMs: SECOND })
  conn.on('wait', (wait: CoreWait) => said.push(wait))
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
  await vi.waitFor(() => expect(said).toEqual([{ waiting: true, write: false }]), { timeout: 5000 })
  rmSync(stuck())
  conn.restart()
  expect(((await read) as { clis: unknown[] }).clis.length).toBeGreaterThan(0)
  expect(conn.wait).toEqual({ waiting: false, write: false })
})

it('says when a write is among what waits, and never sends it again', async () => {
  connect(stuckCore(stuck()))
  await conn.call('clis.registry')
  writeFileSync(stuck(), '')
  const write = conn.call('clis.setOn', { cli: 'codex', on: false }).catch((failure: unknown) => failure)
  await vi.waitFor(() => expect(said).toEqual([{ waiting: true, write: true }]), { timeout: 5000 })
  rmSync(stuck())
  conn.restart()
  expect(await write).toMatchObject({ code: -32000, message: expect.stringContaining('may or may not have happened') })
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
  await vi.waitFor(() => expect(said).toEqual([{ waiting: true, write: false }]), { timeout: 5000 })
})
