import { describe, expect, it } from 'vitest'
import { HOOK_STEPS, howCounts } from '../../src/renderer/src/guide/how-counts'
import type { Rows } from '../../src/renderer/src/switched-off'

const empty = (over: object = {}) => ({ items: [], extraItems: [], hooks: [], folders: [], events: {}, problems: [], extraProblems: [], roots: {}, unreadable: {}, off: [], ...over }) as unknown as Rows

describe('howCounts', () => {
  it('knows nothing before the core has answered', () => {
    expect(howCounts(null, [], null, null)).toEqual({ skills: null, subagents: null, mcp: null, rules: null, hooks: { start: null, before: null, after: null, end: null } })
  })

  it('says 0 only where every file was read', () => {
    expect(howCounts(empty(), [], null, null)).toMatchObject({ skills: 0, subagents: 0, hooks: { before: 0 } })
    expect(howCounts(empty({ unreadable: { codex: ['skill', 'hook'] } }), [], null, null)).toMatchObject({ skills: null, subagents: 0, hooks: { before: null, end: null } })
  })

  it('counts an event in one step only', () => {
    const events = Object.values(HOOK_STEPS).flat()
    expect(new Set(events).size).toBe(events.length)
  })
})
