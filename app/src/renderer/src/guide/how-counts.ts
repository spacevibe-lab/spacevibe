// The figures of How Agents Work, each the number its own page shows; null where that page could not say it for sure.
import type { McpRows, RegistryAgent, RulesSnapshot } from '@shared/wire'
import { buildItemRows } from '../equipment/item-rows'
import { buildHookRows } from '../hooks/hook-rows'
import { buildMcpRows } from '../mcp/mcp-rows'
import { buildFiles, countRules } from '../rules/rule-rows'
import type { Rows } from '../switched-off'

// The events of each step. The others, such as a notification or a compaction, belong to no step of the page.
export const HOOK_STEPS = {
  start: ['SessionStart', 'UserPromptSubmit'],
  before: ['PreToolUse', 'PermissionRequest'],
  after: ['PostToolUse', 'PostToolUseFailure'],
  end: ['Stop', 'StopFailure'],
}
export type HookStep = keyof typeof HOOK_STEPS

export interface HowCounts {
  skills: number | null
  subagents: number | null
  mcp: number | null
  rules: number | null
  hooks: Record<HookStep, number | null>
}

export function howCounts(rows: Rows | null, registry: RegistryAgent[], mcp: McpRows | null, snapshots: RulesSnapshot[] | null): HowCounts {
  // A file that could not be read may hold what is behind a 0.
  const known = (count: number, unread: boolean) => (count === 0 && unread ? null : count)
  const unread = (kind: string) => Object.values(rows?.unreadable ?? {}).some((kinds) => (kinds as string[]).includes(kind))
  const hooks = rows && buildHookRows(rows, registry)
  const step = (key: HookStep) => hooks && known(hooks.filter((h) => HOOK_STEPS[key].includes(h.event)).length, unread('hook'))
  // The path of the global file only names it, and no name is shown here.
  const rules = snapshots && countRules(buildFiles(snapshots, `${rows?.roots.claude ?? '~/.claude'}/settings.json`))
  return {
    skills: rows && known(buildItemRows(rows, registry, 'skill').length, unread('skill')),
    subagents: rows && known(buildItemRows(rows, registry, 'agent').length, unread('agent')),
    mcp: mcp && known(buildMcpRows(mcp, registry).length, !(mcp.claudeRead && mcp.codexRead)),
    rules: rules && known(rules.all, rules.unknown),
    hooks: { start: step('start'), before: step('before'), after: step('after'), end: step('end') },
  }
}
