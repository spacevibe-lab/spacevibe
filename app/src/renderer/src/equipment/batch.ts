// What a write over several picked rows of Skills or Subagents does, worked out before the click. Pure.
import type { RegistryAgent } from '../../../shared/wire'
import { holds, planRemoval, type Copies, type ItemRow, type RemovalPlan } from './item-rows'

const names = new Intl.ListFormat('en', { type: 'conjunction' })
const NAME_LENGTH = 60

// The rows a write is about, for its toast.
export function rowNames(rows: { name: string }[]): string {
  const said = rows.slice(0, 3).map(({ name }) => (name.length > NAME_LENGTH ? `${name.slice(0, NAME_LENGTH - 1)}…` : name))
  return said.join(', ') + (rows.length > 3 ? ` and ${rows.length - 3} more` : '')
}

// What one agent can be given of the picked rows; `drops` when a copy leaves fields out, `also` the agents that read it too.
export interface AddChoice {
  agent: RegistryAgent
  ids: string[]
  rows: { name: string }[]
  drops: string | null // examples of the fields
  carries?: string // what goes along unseen
  note?: string // why it can be given none
  also: string[]
}

export function addChoices(picked: ItemRow[], agents: RegistryAgent[]): AddChoice[] {
  return agents.map((agent) => {
    const slots = picked.flatMap((row) => row.slots.filter((s) => s.agent.id === agent.id && s.toggle.does === 'copy' && row.writeId).map((slot) => ({ row, slot })))
    return {
      agent,
      ids: slots.map(({ row }) => row.writeId!),
      rows: slots.map(({ row }) => row),
      drops: slots.find(({ slot }) => slot.copyDrops)?.slot.copyDrops ?? null,
      note: picked.every((row) => row.slots.some((s) => s.agent.id === agent.id && holds(s))) ? 'Already has them' : 'None of them can be added',
      also: [...new Set(slots.flatMap(({ slot }) => slot.alsoReads))],
    }
  })
}

export interface BatchRemoval {
  going: { row: ItemRow; plan: RemovalPlan }[]
  stays: { row: ItemRow; why: string }[] // the picked rows that stay whole, and why
  ids: string[] // every copy that goes, as `loadout.removeMany` takes them
  expect: { id: string; name: string; stillHave: string[] }[] // what was shown, for the core to check
  nowhere: number // how many no agent has after it
}

// Takes the picked rows from the agents. A row stays whole when the core would refuse it, when an agent that was not chosen
// would lose it too, or when it carries a copy of a row that stays: the batch never takes more than the dialog lists.
export function planBatch(picked: ItemRow[], copies: Copies, agentIds: string[], agentName: (id: string) => string): BatchRemoval {
  const stays: BatchRemoval['stays'] = []
  let going: BatchRemoval['going'] = []
  for (const row of picked) {
    const asked = row.slots.filter((s) => holds(s) && agentIds.includes(s.agent.id)).map((s) => s.agent.id)
    if (asked.length === 0) {
      const unread = row.slots.filter((s) => s.state === 'unknown' && agentIds.includes(s.agent.id)).map((s) => agentName(s.agent.id))
      stays.push({ row, why: unread.length > 0 ? `some files of ${names.format(unread)} could not be read` : `not in ${names.format(agentIds.map(agentName))}` })
      continue
    }
    const plan = planRemoval(row, copies, asked)
    const more = plan.agents.filter((id) => !agentIds.includes(id))
    if (plan.blocked) stays.push({ row, why: plan.blocked })
    else if (more.length > 0) stays.push({ row, why: `${names.format(more.map(agentName))} ${more.length === 1 ? 'reads' : 'read'} the same file` })
    else going.push({ row, plan })
  }
  for (;;) {
    const keys = new Set(going.map(({ row }) => row.key))
    const carries = going.filter(({ plan }) => plan.going.some((m) => !keys.has(m.key)))
    if (carries.length === 0) break
    for (const { row, plan } of carries) stays.push({ row, why: `${names.format(plan.also)} would go too` })
    going = going.filter((g) => !carries.includes(g))
  }
  return {
    going,
    stays,
    ids: [...new Set(going.flatMap(({ plan }) => plan.going.map((m) => m.id)))],
    expect: going.map(({ row, plan }) => {
      const { id, name } = plan.going.find((m) => m.key === row.key)!
      return { id, name, stillHave: plan.stillHave }
    }),
    nowhere: going.filter(({ row, plan }) => plan.stillHave.length === 0 && plan.unsure.length === 0 && !row.slots.some((s) => s.state === 'unknown')).length,
  }
}
