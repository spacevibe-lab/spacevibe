// What a settings file's permission mode means, from Claude Code's pages on permission modes and settings (2026-12-28).
// Like the rules, each file is read on its own: a project's file, managed settings or a flag can choose another mode.
import type { RuleFile, RuleRow } from './rule-rows'

export interface ModeWords {
  lead: string
  mode?: string // as written in the file
  after?: string
  text: string
  open?: boolean // state colour: nothing is held back
}

const AUTO = 'Claude Code checks actions such as shell commands itself instead of asking you, and sets aside rules as wide as Bash(*).'
const ASKS = 'Claude Code asks you when no rule decides, except for simple actions such as reading a file in the project.'
const TEXT = {
  default: ASKS,
  acceptEdits: 'Claude Code edits files and runs commands such as mkdir and mv without asking. For the rest it asks when no rule decides.',
  plan: 'Claude Code reads and makes a plan before it changes anything.',
  auto: AUTO,
  dontAsk: 'Claude Code never asks: what no Allow rule covers is denied, apart from simple actions such as reading a file in the project.',
  bypassPermissions: 'Claude Code runs nearly everything without asking. Allow rules change nothing here; only Ask and Deny rules still hold. Meant for a container or a virtual machine.',
  unknown: 'The file names a permission mode this page does not know.',
}

// null for a project's file that says nothing: then the global one counts.
export function modeWords({ scope, known, mode }: Pick<RuleFile, 'scope' | 'known' | 'mode'>): ModeWords | null {
  const set = mode.default
  if (!known) return scope === 'global' ? { lead: 'Permission mode not known', text: 'The global settings file could not be read.' } : null
  if (scope !== 'global') {
    if (set === null) return null
    if (set === 'auto') return { lead: 'Names', mode: set, after: 'with no effect', text: "Claude Code does not take this mode from a project's file." }
    if (set === 'bypassPermissions') return { lead: 'Names', mode: set, after: 'with no effect', text: "Claude Code does not take this mode from a project's file. Versions before 2.1.257 do, and then ask nothing." }
  }
  if (set === 'unknown') return { lead: 'Permission mode not known', text: TEXT.unknown }
  if (set === 'bypassPermissions' && mode.bypassOff) return { lead: 'Names', mode: set, after: 'but blocks it', text: 'disableBypassPermissionsMode in the same file keeps sessions out of this mode.' }
  if ((set === 'auto' || set === null) && mode.autoOff) return { lead: 'Sessions start in', mode: 'default', after: 'because auto mode is turned off', text: ASKS }
  if (set === null) return { lead: 'No permission mode set', text: `A terminal session then starts in auto mode from Claude Code 2.1.283. ${AUTO}` }
  return { lead: 'Sessions start in', mode: set, text: TEXT[set], open: set === 'bypassPermissions' }
}

// An allow for all of Bash, which auto mode leaves out.
export const autoSkips = (row: Pick<RuleRow, 'rule' | 'wide' | 'verdict'>) => row.wide && row.verdict === 'allow' && /^Bash(\(|$)/.test(row.rule)
