// How the Usage page writes and draws what one `tokens.query` answered. The core does every sum.
import type { AdeSpeed, UsageAmount, UsageRow } from '@shared/wire'

export const when = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export type Measure = 'cost' | 'tokens' | 'sessions'

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })
const whole = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const cents = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

export function money(usd: number | null): string {
  if (usd === null) return 'n/a'
  if (usd > 0 && usd < 0.01) return '<$0.01'
  return usd === 0 || usd >= 9.995 ? whole.format(usd) : cents.format(usd)
}

export const amount = (n: number) => compact.format(n)

// The cost of a row, with what it leaves out in words. Tokens without a price are never written as $0.
export function costHint(row: UsageAmount): string {
  if (row.usd === null) return row.tokens > 0 ? `Unmeasurable: no price is known for these ${amount(row.tokens)} tokens` : 'Nothing used'
  return `Estimated ${money(row.usd)}${row.unpricedTokens > 0 ? `, without ${amount(row.unpricedTokens)} tokens that have no known price` : ''}`
}

// The most expensive first, and what has no price last, by its tokens.
export const byCost = <A extends UsageAmount>(parts: A[]): A[] => [...parts].sort((a, b) => (b.usd ?? -1) - (a.usd ?? -1) || b.tokens - a.tokens)

export const valueOf = (row: UsageAmount, measure: Measure): number => (measure === 'cost' ? (row.usd ?? 0) : row[measure])

export function valueText(row: UsageAmount, measure: Measure): string {
  if (measure === 'cost') return row.usd === null && row.tokens === 0 ? '$0' : money(row.usd)
  return amount(row[measure])
}

// Three round steps from 0 to at least the largest value, highest first.
export function ticks(largest: number, measure: Measure): number[] {
  const least = measure === 'cost' ? 0.01 : 1
  const rough = Math.max(largest / 3, least)
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = Math.max(least, [1, 1.5, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough * 0.999999) ?? 10 * power)
  const round = measure === 'cost' ? step : Math.ceil(step)
  return [3, 2, 1, 0].map((n) => n * round)
}

export function tickText(value: number, step: number, measure: Measure): string {
  if (measure !== 'cost') return amount(value)
  if (value >= 1000) return `$${amount(value)}`
  return Number.isInteger(step) ? whole.format(value) : cents.format(value)
}

const shortDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
export const dayName = (day: string) => shortDay.format(new Date(day))

// The dates written under the bars, counted back from today so that today always has its own.
export function labelled(index: number, count: number): boolean {
  const every = count <= 7 ? 1 : count <= 30 ? 3 : 10
  return (count - 1 - index) % every === 0
}

export function age(at: number, now: number): string {
  const minutes = Math.max(0, Math.floor((now - at) / 60_000))
  if (minutes < 60) return minutes < 1 ? 'Now' : `${minutes}m`
  return minutes < 24 * 60 ? `${Math.floor(minutes / 60)}h` : `${Math.floor(minutes / (24 * 60))}d`
}

export const nameOf = (row: UsageRow) => row.name ?? 'Unknown project'

// The rows of the ADE list: the app that ran the agents, or what the log says in place of one.
const ADE_ABOUT: Record<string, string> = {
  'command-line': 'Terminal app not known',
  sdk: 'Run by a program',
  vscode: 'In VS Code or an editor built on it',
  '': 'The logs name no app',
}

export function adeText(row: UsageRow): { name: string; about?: string } {
  return { name: row.name ?? 'Unknown', about: ADE_ABOUT[row.key] ?? (row.key.startsWith('log:') ? 'The name its logs give' : undefined) }
}

export type Timing = 'latency' | 'rate' | 'start'

const seconds = (ms: number) => `${ms < 9950 ? (ms / 1000).toFixed(1) : Math.round(ms / 1000)}s`
const timingText = (timing: Timing, value: number) => (timing === 'rate' ? String(Math.round(value)) : seconds(value))

const WHAT: Record<Timing, (codex: boolean) => string> = {
  latency: (codex) => (codex ? 'from the prompt to the first token, measured by Codex' : 'from the request to the end of the first block, thinking included'),
  rate: () => 'output tokens a second, waiting included',
  start: (codex) => (codex ? 'from the new session to its first turn' : 'from the start of the process to its first record'),
}

// One speed of one agent in an ADE. "~" marks what is worked out from the times in the logs; only Codex measures its own
// latency. The model weighs more than the app, so the hint has each model's own figure.
export function speedText(speed: AdeSpeed, timing: Timing, agent: string): { text: string; hint: string; known: boolean } {
  const { value, count } = speed[timing]
  const codex = speed.cli === 'codex'
  const [one, many] = timing === 'start' ? ['session', 'sessions'] : timing === 'latency' && codex ? ['turn', 'turns'] : ['reply', 'replies']
  const things = `${count.toLocaleString('en')} ${count === 1 ? one : many}`
  if (value === null) return { text: 'n/a', hint: `${agent}: ${count === 0 ? 'the logs give no time for this' : `only ${things} timed, too few to say`}`, known: false }
  const measured = codex && timing === 'latency'
  const models = timing === 'start' ? [] : speed.models.flatMap((m) => (m[timing].value === null ? [] : [`${m.model} ${timingText(timing, m[timing].value)}`])).slice(0, 4)
  return {
    text: `${measured ? '' : '~'}${timingText(timing, value)}`,
    hint: `${agent}: ${measured ? '' : 'estimate, '}${WHAT[timing](codex)}. Median of ${things}${models.length > 0 ? `. ${models.join(', ')}` : ''}`,
    known: true,
  }
}

export function matching<R extends UsageRow>(rows: R[], text: string, written: (row: UsageRow) => string): R[] {
  const wanted = text.trim().toLowerCase()
  return wanted ? rows.filter((row) => written(row).toLowerCase().includes(wanted)) : rows
}
