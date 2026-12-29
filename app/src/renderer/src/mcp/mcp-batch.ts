// What a write over several picked rows of the MCP servers page does, worked out before the click. Pure.
import type { RegistryAgent } from '../../../shared/wire'
import type { AddChoice } from '../equipment/batch'
import { holds } from '../equipment/item-rows'
import { hiddenCount, PROJECT_SERVERS, type McpRow, type McpSlot } from './mcp-rows'

const names = new Intl.ListFormat('en', { type: 'conjunction' })

// The agents that keep the server after a removal, for the core to check: the files change outside SpaceVibe, and the last one
// must never lose it unasked.
export function stillHave(row: McpRow, agentIds: string[]): string[] {
  const shown = Object.entries(row.server.cells).flatMap(([id, cell]) => (cell.definition && !agentIds.includes(id) ? id : []))
  return [...shown, ...(row.server.offKeep ?? [])]
}

export function mcpAddChoices(picked: McpRow[], agents: RegistryAgent[]): AddChoice[] {
  return agents.map((agent) => {
    const slots = picked.flatMap((row) => row.slots.filter((s) => s.agent.id === agent.id && s.toggle.does === 'copy').map((slot) => ({ row, slot })))
    const carried = slots.reduce((n, { slot }) => n + (slot.cell.copy?.ok ? slot.cell.copy.carries : 0), 0)
    return {
      agent,
      ids: slots.map(({ row }) => row.key),
      rows: slots.map(({ row }) => row),
      drops: slots.find(({ slot }) => slot.copyDrops)?.slot.copyDrops ?? null,
      carries: carried > 0 ? `Carries ${hiddenCount(carried)}` : undefined,
      note: picked.every((row) => row.slots.some((s) => s.agent.id === agent.id && holds(s))) ? 'Already has them' : 'None of them can be added',
      also: [],
    }
  })
}

export interface McpBatch {
  going: { row: McpRow; slots: McpSlot[] }[]
  stays: { row: McpRow; why: string }[] // the picked rows that stay whole, and why
  servers: { id: string; agents: string[]; expect: { stillHave: string[] } }[] // as `mcp.removeMany` takes them
  nowhere: number // how many no agent has after it, as far as every agent could be looked at
  unsure: string[] // agents that may still have one, because their file could not be read
}

export function planMcpBatch(picked: McpRow[], agentIds: string[]): McpBatch {
  const going: McpBatch['going'] = []
  const stays: McpBatch['stays'] = []
  for (const row of picked) {
    const asked = row.slots.filter((s) => agentIds.includes(s.agent.id))
    const slots = asked.filter((s) => holds(s) && s.cell.removable)
    if (slots.length > 0) {
      going.push({ row, slots })
      continue
    }
    const unread = asked.filter((s) => s.state === 'unknown').map((s) => s.agent.name)
    const notLooked = asked.every((s) => s.state === 'notRead')
    stays.push({ row, why: unread.length > 0 ? `the file of ${names.format(unread)} could not be read` : notLooked ? PROJECT_SERVERS : `not in ${names.format(asked.map((s) => s.agent.name))}` })
  }
  const unread = ({ row }: McpBatch['going'][number]) => row.slots.filter((s) => s.state === 'unknown').map((s) => s.agent.name)
  // A project's own server is never looked for in Codex, and an agent that is off can have a file that could not be read.
  const allLookedAt = ({ row }: McpBatch['going'][number]) => !row.server.offUnsure && row.slots.every((s) => s.state !== 'unknown' && s.state !== 'notRead')
  const servers = going.map(({ row, slots }) => {
    const agents = slots.map((s) => s.agent.id)
    return { id: row.key, agents, expect: { stillHave: stillHave(row, agents) } }
  })
  return {
    going,
    stays,
    servers,
    nowhere: going.filter((g, i) => servers[i].expect.stillHave.length === 0 && allLookedAt(g)).length,
    unsure: [...new Set(going.flatMap(unread))],
  }
}
