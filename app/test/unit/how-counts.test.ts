import { describe, expect, it } from 'vitest'
import { HOOK_STEPS, howCounts } from '../../src/renderer/src/guide/how-counts'
import type { McpRows, RulesSnapshot } from '../../src/shared/wire'
import type { Rows } from '../../src/renderer/src/switched-off'

const empty = (over: object = {}) => ({ items: [], extraItems: [], hooks: [], folders: [], events: {}, problems: [], extraProblems: [], roots: {}, unreadable: {}, off: [], ...over }) as unknown as Rows

describe('howCounts', () => {
  it('knows nothing before the core has answered', () => {
    expect(howCounts(null, [], null, null, null)).toEqual({ skills: null, subagents: null, mcp: null, rules: null, hooks: { start: null, before: null, after: null, end: null } })
  })

  it('gives a figure only where every file was read', () => {
    expect(howCounts(empty(), [], null, null, null)).toMatchObject({ skills: 0, subagents: 0, hooks: { before: 0 } })
    expect(howCounts(empty({ unreadable: { codex: ['skill', 'hook'] } }), [], null, null, null)).toMatchObject({ skills: null, subagents: 0, hooks: { before: null, end: null } })
  })

  it('leaves out MCP servers when one config could not be read', () => {
    const mcp = (codexRead: boolean) => ({ agents: [], servers: [], claudeRead: true, codexRead }) as unknown as McpRows
    expect(howCounts(null, [], mcp(true), null, null).mcp).toBe(0)
    expect(howCounts(null, [], mcp(false), null, null).mcp).toBeNull()
  })

  it('counts the global file once when the home folder is a project', () => {
    const file = { exists: true, notReadable: false, problems: [], grid: [], rules: [{ id: 'a', rule: 'Bash', tool: 'Bash', verdict: 'deny', wide: true }] }
    const both = [{ ...file, scope: 'global', dir: null, fileLabel: '' }, { ...file, scope: 'project', dir: '/h', fileLabel: '.claude/settings.json' }] as unknown as RulesSnapshot[]
    expect(howCounts(null, [], null, both, '/h').rules).toBe(1)
  })

  it('counts an event in one step only', () => {
    const events = Object.values(HOOK_STEPS).flat()
    expect(new Set(events).size).toBe(events.length)
  })
})
