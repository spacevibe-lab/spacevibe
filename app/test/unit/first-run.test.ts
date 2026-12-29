import { expect, test } from 'vitest'
import type { FoundAgent, RegistryAgent } from '../../src/shared/wire'
import { firstRun } from '../../src/renderer/src/agents/first-run'
import type { Rows } from '../../src/renderer/src/switched-off'

const supports = { skill: true, agent: true, hook: true, rule: true, logs: true, limits: true }
const registry: RegistryAgent[] = [{ id: 'claude', name: 'Claude Code', supports }, { id: 'codex', name: 'Codex', supports }]
const rows: Rows = { usage: 'ready', items: [], hooks: [], events: {}, extraItems: [], problems: [], extraProblems: [], folders: [], roots: {} }
const absent: FoundAgent[] = registry.map(({ id, name }) => ({ id, name, state: 'absent' }))
const run = (change: Partial<Parameters<typeof firstRun>[0]> = {}) => firstRun({ rows, registry, off: [], found: absent, ...change })

test('is there only while no agent has a settings folder', () => {
  expect(run()?.agents.map((a) => a.installed)).toEqual([false, false])
  expect(run({ rows: null })).toBeNull()
  expect(run({ found: [{ ...absent[0], stateFile: '/h/.claude.json' }, absent[1]] })).toBeNull()
  expect(run({ found: [absent[0], { ...absent[1], state: 'folderOnly', folder: '/h/.codex' }] })).toBeNull()
  expect(run({ found: [{ ...absent[0], state: 'program', program: '/b/claude', folder: '/h/.claude' }, absent[1]] })).toBeNull()
})

test('counts an agent that is turned off', () => {
  expect(run({ registry: [], off: registry })?.agents).toHaveLength(2)
  expect(run({ registry: [registry[0]], off: [registry[1]], found: [absent[0], { ...absent[1], state: 'folderOnly', folder: '/h/.codex' }] })).toBeNull()
})

test('says nothing of the kind when files could not be read', () => {
  expect(run({ rows: { ...rows, unreadable: { codex: ['skill'] } } as Rows })).toBeNull()
})

test('gives the command to start an installed agent, and names the ones not read', () => {
  const first = run({ found: [{ ...absent[0], state: 'program', program: '/b/claude' }, absent[1], { id: 'opencode', name: 'OpenCode', state: 'program' }, { id: 'goose', name: 'Goose', state: 'commandOnly' }] })
  expect(first?.agents.map((a) => a.command)).toEqual(['claude', 'curl -fsSL https://chatgpt.com/codex/install.sh | sh'])
  expect(first?.others).toEqual(['OpenCode'])
})
