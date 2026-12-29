import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { CoreConnection } from '../../src/main/core/connection'
import { CORE_METHODS, isCoreMethod } from '../../src/shared/methods'
import { coreBinary, makeFixtureHome, type FixtureHome } from '../fixture'

let home: FixtureHome
let conn: CoreConnection

beforeAll(() => {
  home = makeFixtureHome()
  conn = new CoreConnection({ binary: coreBinary(), env: home.env, client: { name: 'winch-test', version: '0' } })
})

afterAll(() => {
  conn.close()
  home.remove()
})

describe('CoreConnection against the built core', () => {
  it('hands shakes and lists the same methods the bridge forwards', async () => {
    const id = await conn.coreIdentity()
    expect(id.protocolVersion).toBe(1)
    expect([...id.methods].filter((m) => m !== 'initialize').sort()).toEqual([...CORE_METHODS].sort())
  })

  it('reads the registry and the loadout of the fixture home', async () => {
    const reg = (await conn.call('clis.registry')) as { clis: { id: string }[] }
    expect(reg.clis.map((c) => c.id)).toContain('claude')
    const rows = (await conn.call('loadout.rows')) as { items: unknown[] }
    expect(rows.items.length).toBeGreaterThan(0)
  })

  it('passes the core error status through', async () => {
    await expect(conn.call('journal.undo', { id: 'no-such-entry' })).rejects.toMatchObject({ code: -32000, status: 404 })
  })

  it('starts a new core after the old one dies', async () => {
    const session = (conn as unknown as { session: { kill(): void } }).session
    session.kill()
    await new Promise((r) => setTimeout(r, 100))
    const reg = (await conn.call('clis.registry')) as { clis: unknown[] }
    expect(reg.clis.length).toBeGreaterThan(0)
  })

  it('forwards activity reports after a subscribe', async () => {
    const report = (await conn.call('activity.subscribe', { intervalMs: 1000 })) as { sessions?: unknown[] }
    expect(report).toBeTypeOf('object')
    await conn.call('activity.unsubscribe')
  })

  it('ends a subscription that is still being answered, and does not give it to the next core', async () => {
    const reports: unknown[] = []
    const onNotification = (method: string) => method === 'activity/report' && reports.push(method)
    conn.on('notification', onNotification)
    const running = () => (conn as unknown as { session: { kill(): void } | null }).session
    await Promise.all([conn.call('activity.subscribe', { intervalMs: 1000 }), conn.call('activity.unsubscribe')])
    await new Promise((r) => setTimeout(r, 1500))
    expect(reports).toEqual([])

    await conn.call('activity.subscribe', { intervalMs: 1000 })
    await expect.poll(() => reports.length, { timeout: 5000 }).toBeGreaterThan(0)
    const leaving = conn.call('activity.unsubscribe').catch(() => {})
    running()?.kill()
    await leaving
    await new Promise((r) => setTimeout(r, 500))
    expect(running()).toBeNull()
    expect(await conn.call('activity.unsubscribe')).toEqual({})
    expect(running()).toBeNull()
    conn.off('notification', onNotification)
  })
})

describe('CoreConnection with a core that no longer starts', () => {
  it('does not start one core after the other for a remembered subscription', async () => {
    const starts = join(home.dir, 'starts')
    const once = join(home.dir, 'once-core')
    writeFileSync(once, `#!/bin/sh\necho x >> '${starts}'\n[ "$(wc -l < '${starts}')" -gt 1 ] && exit 1\nexec '${coreBinary()}' "$@"\n`, { mode: 0o755 })
    const broken = new CoreConnection({ binary: once, env: home.env, client: { name: 'winch-test', version: '0' } })
    await broken.call('activity.subscribe')
    ;(broken as unknown as { session: { kill(): void } }).session.kill()
    await new Promise((r) => setTimeout(r, 2500)) // the next ones would come after 0.25, 0.5 and 1 second
    expect(readFileSync(starts, 'utf8')).toBe('x\nx\n')
    broken.close()
  })
})

describe('method list', () => {
  it('refuses names outside the table', () => {
    expect(isCoreMethod('loadout.rows')).toBe(true)
    expect(isCoreMethod('initialize')).toBe(false)
    expect(isCoreMethod('statusline.capture')).toBe(false)
    expect(isCoreMethod(42)).toBe(false)
  })
})
