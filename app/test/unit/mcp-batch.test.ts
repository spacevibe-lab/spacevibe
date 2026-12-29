import { describe, expect, it } from 'vitest'
import { mcpAddChoices, planMcpBatch } from '../../src/renderer/src/mcp/mcp-batch'
import { buildMcpRows } from '../../src/renderer/src/mcp/mcp-rows'
import { mcpWithout } from '../../src/renderer/src/switched-off'
import type { McpCell, McpRows, McpServer, RegistryAgent } from '../../src/shared/wire'

const supports = { skill: true, agent: true, hook: true, rule: true, logs: true, limits: true }
const AGENTS: RegistryAgent[] = [
  { id: 'claude', name: 'Claude Code', supports },
  { id: 'codex', name: 'Codex', supports },
]
const has: McpCell = { state: 'on', definition: { transport: 'stdio', command: 'npx', hidden: [], scriptMissing: [] }, use: 'counted', last: '2026-12-21', removable: true, switchable: true }
const missing = (carries = 0): McpCell => ({ state: 'missing', copy: { ok: true, carries, drops: [], signIn: false }, removable: false, switchable: false })
const refused: McpCell = { state: 'missing', copy: { ok: false, reason: 'Codex has no SSE' }, removable: false, switchable: false }
const unknown: McpCell = { state: 'unknown', removable: false, switchable: false }
const server = (name: string, claude: McpCell, codex: McpCell, more: Partial<McpServer> = {}): McpServer => ({ id: name, name, source: 'user', cells: { claude, codex }, rules: [], runsWithoutAsking: [], differs: false, ...more })
const data = (...servers: McpServer[]): McpRows => ({ usage: 'ready', servers, projects: [], problems: [], agents: ['claude', 'codex'], rulesRead: true, claudeRead: true, codexRead: true })
const rows = (...servers: McpServer[]) => buildMcpRows(data(...servers), AGENTS)

describe('planMcpBatch', () => {
  it('takes each server only from the ticked agents that have it, and tells the core who keeps it', () => {
    const batch = planMcpBatch(rows(server('both', has, has), server('claude-only', has, missing()), server('codex-only', missing(), has)), ['claude'])
    expect(batch.servers).toEqual([
      { id: 'both', agents: ['claude'], expect: { stillHave: ['codex'] } },
      { id: 'claude-only', agents: ['claude'], expect: { stillHave: [] } },
    ])
    expect(batch.nowhere).toBe(1)
    expect(batch.stays.map(({ row, why }) => [row.name, why])).toEqual([['codex-only', 'not in Claude Code']])
  })

  it('never says that a server is in no agent while a file could not be read', () => {
    const batch = planMcpBatch(rows(server('a', has, unknown)), ['claude'])
    expect(batch).toMatchObject({ nowhere: 0, unsure: ['Codex'] })
    expect(planMcpBatch(rows(server('a', has, unknown)), ['codex']).stays[0].why).toBe('the file of Codex could not be read')
  })

  it('never says so of an agent it did not look at: a project\'s own server, or an agent that is off and unreadable', () => {
    const notRead: McpCell = { state: 'notRead', removable: false, switchable: false }
    expect(planMcpBatch(rows(server('mine', has, notRead, { source: 'local', project: '/w/bench' })), ['claude'])).toMatchObject({ nowhere: 0, unsure: [] })
    const shown = mcpWithout(data(server('a', has, unknown)), ['codex'], {})
    expect(planMcpBatch(buildMcpRows(shown, AGENTS), ['claude']).nowhere).toBe(0)
  })

  it('counts an agent that is turned off as one that keeps the server', () => {
    const shown = mcpWithout(data(server('both', has, has)), ['codex'], {})
    const batch = planMcpBatch(buildMcpRows(shown, AGENTS), ['claude'])
    expect(batch.servers[0].expect).toEqual({ stillHave: ['codex'] })
    expect(batch.nowhere).toBe(0)
  })
})

describe('mcpAddChoices', () => {
  it('offers an agent only what it can be given, with the number of hidden values that go along', () => {
    const [claude, codex] = mcpAddChoices(rows(server('a', has, missing(2)), server('b', has, missing(1)), server('sse', has, refused), server('both', has, has)), AGENTS)
    expect(claude).toMatchObject({ ids: [], note: 'Already has them' })
    expect(codex).toMatchObject({ ids: ['a', 'b'], carries: 'Carries 3 hidden values' })
  })
})
