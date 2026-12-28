// What a settings file's permission mode means, from Claude Code's pages on permission modes and settings (2026-12-28).
// Like the rules, each file is read on its own: a project's file, managed settings or a flag can choose another mode.
import type { RuleFile, RuleRow } from './rule-rows'

export interface ModeWords {
  lead: string
  mode?: string // as written in the file
  after?: string
  text: string
  tag: string // short, for the header of a project's file
  open?: boolean // state colour: nothing is held back
}
type Of = Pick<RuleFile, 'scope' | 'known' | 'mode'>

const AUTO = 'Claude Code checks actions such as shell commands itself instead of asking you, and sets aside the widest Allow rules, such as one for all of Bash.'
const ASKS = 'Claude Code asks you when no rule decides, except for simple actions such as reading a file in the project.'
const TEXT = {
  default: ASKS,
  acceptEdits: 'Claude Code edits files and runs commands such as mkdir and mv without asking. For the rest it asks when no rule decides.',
  plan: 'Claude Code explores and writes a plan first. Commands it runs meanwhile can still change files.',
  auto: AUTO,
  dontAsk: 'Claude Code never asks: what no Allow rule covers is denied, apart from simple actions such as reading a file in the project.',
  bypassPermissions: 'Claude Code runs nearly everything without asking. Allow rules change nothing here; only Ask and Deny rules still hold.',
  unknown: 'The file names a permission mode this page does not know.',
}

function globalWords({ known, mode }: Of): Omit<ModeWords, 'tag'> {
  const set = mode.default
  if (!known) return { lead: 'Permission mode of Claude Code not known', text: 'The global settings file could not be read.' }
  if (set === 'unknown') return { lead: 'Permission mode of Claude Code not known', text: TEXT.unknown }
  if (set === 'bypassPermissions' && mode.bypassOff) return { lead: 'The global file names', mode: set, after: 'but blocks it', text: 'disableBypassPermissionsMode in the same file keeps sessions out of this mode.' }
  if ((set === 'auto' || set === null) && mode.autoOff) return { lead: 'Claude Code starts in', mode: 'default', after: 'because auto mode is turned off', text: ASKS }
  if (set === null) return { lead: 'Claude Code chooses its permission mode', text: `The global file sets none. In a terminal, version 2.1.283 and later start in auto mode, and earlier ones may start in default. In auto mode ${AUTO}` }
  return { lead: 'Claude Code starts in', mode: set, text: TEXT[set], open: set === 'bypassPermissions' }
}

// Claude Code takes neither auto nor bypassPermissions from a project's file, but it does take the keys that turn them off.
// null for a file that says nothing: then the global one counts.
function projectWords({ known, mode }: Of): ModeWords | null {
  const { default: set, autoOff, bypassOff } = mode
  if (!known) return null
  const off = [autoOff && 'auto mode', bypassOff && 'bypassPermissions'].filter(Boolean).join(' and ')
  const blocks = off && `It also keeps sessions here out of ${off}.`
  if (set === null) return off ? { lead: `Turns off ${off}`, text: `Sessions in this project do not start in ${off.replace(' and ', ' or ')}, whatever the global file says.`, tag: `${off} off` } : null
  if (set === 'unknown') return { lead: 'Permission mode not known', text: [TEXT.unknown, blocks].filter(Boolean).join(' '), tag: 'mode not known' }
  const taken = set !== 'auto' && set !== 'bypassPermissions'
  const text = taken
    ? TEXT[set]
    : `Claude Code does not take this mode from a project's file.${set === 'bypassPermissions' ? ` If no other file sets a mode, terminal sessions here start in default.${bypassOff ? '' : ' Versions before 2.1.257 do take it.'}` : ''}`
  return { lead: 'Sets', mode: set, after: taken ? undefined : 'but it is ignored', text: [text, blocks].filter(Boolean).join(' '), tag: taken ? `mode ${set}` : `${set} ignored` }
}

export const modeWords = (file: Of): ModeWords | null => (file.scope === 'global' ? { ...globalWords(file), tag: '' } : projectWords(file))

// An allow for all of Bash, which auto mode leaves out.
export const autoSkips = (row: Pick<RuleRow, 'rule' | 'wide' | 'verdict'>) => row.wide && row.verdict === 'allow' && /^Bash(\(|$)/.test(row.rule)
