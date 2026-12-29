// What the pages say before there is an agent to read: SpaceVibe opened on a Mac with no settings of Claude Code or Codex.
import type { Loadout } from '../loadout'
import { agentRows, notRead } from './agent-rows'

// The vendors' own commands for a Mac, read on 2026-12-29 (code.claude.com/docs/en/quickstart, learn.chatgpt.com/docs/codex/cli).
// They are only shown and copied; SpaceVibe never runs one (S-R4).
const INSTALL: Record<string, string> = {
  claude: 'curl -fsSL https://claude.ai/install.sh | bash',
  codex: 'curl -fsSL https://chatgpt.com/codex/install.sh | sh',
}
const START: Record<string, string> = { claude: 'claude', codex: 'codex' }

export interface FirstAgent {
  id: string
  name: string
  installed: boolean // its program is here, and it has written no settings yet
  command: string | null
}
export interface FirstRun {
  agents: FirstAgent[]
  others: string[] // agents that are here and that SpaceVibe does not read yet
}

// Null as soon as one agent, turned off or not, has a settings folder, a `.claude.json` or anything else SpaceVibe lists, or could not be read:
// the pages have something to say then.
export function firstRun({ rows, registry, off, found }: Pick<Loadout, 'rows' | 'registry' | 'off' | 'found'>): FirstRun | null {
  if (!rows) return null
  const all = [...registry, ...off]
  // `off` out of the rows, so that what an agent that is off has counts too.
  const listed = agentRows({ ...rows, off: undefined }, all, found, null, false)
  const agents = listed.map(({ agent, place, figures }) => {
    const installed = place === 'here'
    const empty = !found.some((f) => f.id === agent.id && (f.folder || f.stateFile)) && [figures.skills, figures.subagents, figures.hooks].every((f) => !f.partial && !f.value)
    return { empty: empty && place !== 'folder', id: agent.id, name: agent.name, installed, command: (installed ? START : INSTALL)[agent.id] ?? null }
  })
  if (agents.length === 0 || agents.some((a) => !a.empty)) return null
  return {
    agents: agents.map(({ empty: _, ...agent }) => agent),
    others: notRead(found, all).filter((f) => f.place === 'here').map((f) => f.name),
  }
}
