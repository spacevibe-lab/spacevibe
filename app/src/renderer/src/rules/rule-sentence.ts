// What a rule does, in plain words, for the rule's panel (GD3). It says what the rule itself asks for: another rule or file
// can still be stricter, which the line under the verdict says.
import type { Verdict } from '@shared/wire'
import type { RuleRow } from './rule-rows'

export type Words = (string | { code: string })[]
type Verb = [plain: string, third: string, ing: string]
const RUN: Verb = ['run', 'runs', 'running']
const READ: Verb = ['read', 'reads', 'reading']
const CHANGE: Verb = ['change', 'changes', 'changing']
const OPEN: Verb = ['open', 'opens', 'opening']
// An allow for a command that starts with one of these does not cover what it then runs, so it still asks.
const WRAPPERS = /^(watch|setsid|ionice|flock|find)\b/
// Claude Code asks before it writes to these, whatever a rule allows.
const PROTECTED = ', except for protected files such as those in .git and .claude'
const USE: Verb = ['use', 'uses', 'using']

function deed({ rule, wide, verdict }: Pick<RuleRow, 'rule' | 'wide' | 'verdict'>): { verb: Verb; what: Words; end?: string } | null {
  const [, tool, inner] = /^([\w*-]+)(?:\((.*)\))?$/s.exec(rule) ?? []
  if (!tool) return null
  if (tool.startsWith('mcp__')) {
    const [, server, name] = /^mcp__([^*]+?)(?:__(\*|[^*]+))?$/.exec(tool) ?? []
    if (!server || inner !== undefined) return null
    return { verb: USE, what: name && name !== '*' ? ['the tool ', { code: name }, ' of the MCP server ', { code: server }] : ['any tool of the MCP server ', { code: server }] }
  }
  if (tool.includes('*')) return null
  // With (*), an allow for a file tool may hold in the working directories only: that depends on the version of Claude Code.
  const writes = /^(Edit|Write|NotebookEdit)$/.test(tool)
  if (wide) {
    const folders = inner !== undefined && (writes || tool === 'Read') ? ', at least in its working folders' : ''
    const end = verdict === 'allow' ? folders + (writes ? PROTECTED : '') : verdict === 'ask' && tool === 'Bash' ? ', unless your sandbox settings let it run' : ''
    return { verb: USE, what: ['the ', { code: tool }, ' tool'], end }
  }
  if (!inner) return null
  if (tool === 'Bash') {
    if (/^\w+\s*:(?!\*$)/.test(inner)) return null // Tool(parameter:value), which Claude Code ignores for a command
    if (verdict === 'allow' && inner.includes('*') && WRAPPERS.test(inner)) return null
    const start = /^([^*]*[^*\s:])(?::\*| \*)$/.exec(inner)?.[1]
    return { verb: RUN, what: start ? ['a command that starts with ', { code: start }] : inner.includes('*') ? ['a command that matches ', { code: inner }] : ['the command ', { code: inner }] }
  }
  if (tool === 'Read' || tool === 'Edit') {
    if (inner.startsWith('!')) return null // takes files out of the rules before it, so it does the opposite
    return { verb: tool === 'Read' ? READ : CHANGE, what: ['a file that matches ', { code: inner }], end: verdict === 'allow' && writes ? PROTECTED : '' }
  }
  const site = tool === 'WebFetch' && /^domain:(\S+)$/.exec(inner)?.[1]
  return site ? { verb: OPEN, what: [site.includes('*') ? 'a page of a site that matches ' : 'a page from ', { code: site }] } : null
}

const SAY: Record<Verdict, (verb: Verb) => [string, string]> = {
  allow: ([plain]) => [`Lets Claude Code ${plain} `, ' without asking you'],
  ask: ([, third]) => [`Claude Code asks you before it ${third} `, ''],
  deny: ([, , ing]) => [`Stops Claude Code from ${ing} `, ''],
}

// null for a rule whose effect SpaceVibe does not know: then the panel shows the rule alone, as before.
export function ruleSentence(row: Pick<RuleRow, 'rule' | 'wide' | 'verdict' | 'valid' | 'masked'>): Words | null {
  const found = row.valid && !row.masked ? deed(row) : null
  if (!found) return null
  const [before, after] = SAY[row.verdict](found.verb)
  return [before, ...found.what, `${after}${found.end ?? ''}.`]
}
