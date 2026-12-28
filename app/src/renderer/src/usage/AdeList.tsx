import { ArrowDown, Clock, Coins } from 'lucide-react'
import { cn } from 'cn'
import type { AdeRow, RegistryAgent } from '@shared/wire'
import { Short } from '../equipment/cells'
import { AgentFrame } from '../limits/LimitList'
import { AdeMark } from './AdeMark'
import { adeText, age, amount, byCost, costHint, money, speedText, when, type Timing } from './usage-rows'

const COST = 'w-16 shrink-0 @[760px]/list:w-20'
const AGENT = 'w-22 shrink-0 @[760px]/list:w-24'
const SPEED = 'w-14 shrink-0 @[760px]/list:w-16'
const TOKENS = 'w-18 shrink-0 @[760px]/list:w-22'
const LAST = 'hidden w-16 shrink-0 @[760px]/list:block'
const TIMINGS: { key: Timing; label: string }[] = [
  { key: 'latency', label: 'Latency' },
  { key: 'rate', label: 'Tok/s' },
  { key: 'start', label: 'Start' },
]

// What each app that ran the agents used, and how fast the agents were in it. An agent has a line of its own in the row,
// because two agents are not timed alike and one figure for both would say nothing.
export function AdeList({ rows, agents, now }: { rows: AdeRow[]; agents: RegistryAgent[]; now: Date }) {
  const nameOf = (id: string) => agents.find((a) => a.id === id)?.name ?? id
  return (
    <div className="@container/list tabular-nums" role="table" aria-label="Usage by ADE">
      <div role="row" className="flex h-9 items-center gap-3 border-b px-3 text-xs whitespace-nowrap text-muted-foreground @[760px]/list:gap-4">
        <span role="columnheader" className="min-w-0 flex-1">ADE</span>
        <span role="columnheader" aria-sort="descending" className={cn(COST, 'flex items-center gap-1 text-foreground')}>Est. cost<ArrowDown className="size-3" strokeWidth={1.75} aria-hidden /></span>
        <span role="columnheader" className={TOKENS}>Tokens</span>
        <span role="columnheader" className={AGENT}>Agents</span>
        {TIMINGS.map((t) => <span key={t.key} role="columnheader" className={SPEED}>{t.label}</span>)}
        <span role="columnheader" className={LAST}>Last used</span>
      </div>
      <div role="rowgroup" className="pt-2">
        {rows.map((row) => {
          const { name, about } = adeText(row)
          const parts = byCost(row.clis)
          return (
            <div key={row.key} role="row" data-usage={row.key} className="flex min-h-14 items-center gap-3 rounded-xl px-3 py-2 transition-colors duration-75 hover:bg-card @[760px]/list:gap-4">
              <span role="cell" className="flex min-w-0 flex-1 items-center gap-3">
                <AdeMark id={row.key} name={name} />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate" title={name}>{name}</span>
                  {about && <span className="truncate text-xs text-muted-foreground" title={about}>{about}</span>}
                </span>
              </span>
              <span role="cell" className={cn(COST, 'font-medium')}>
                <Short hint={costHint(row)} muted={row.usd === null}>{money(row.usd)}</Short>
              </span>
              <span role="cell" className={TOKENS}>
                <Short icon={<Coins />} hint={`${row.tokens.toLocaleString('en')} tokens, ${row.sessions} ${row.sessions === 1 ? 'session' : 'sessions'}`}>{amount(row.tokens)}</Short>
              </span>
              <span role="cell" className={cn(AGENT, 'flex flex-col gap-2')}>
                {parts.map((p) => (
                  <span key={p.cli} data-agent={p.cli} className="flex h-6 items-center">
                    <Short hint={`${nameOf(p.cli)}: ${costHint(p)}`} muted={p.usd === null} icon={<AgentFrame id={p.cli} name={nameOf(p.cli)} />}>{money(p.usd)}</Short>
                  </span>
                ))}
              </span>
              {TIMINGS.map(({ key }) => (
                <span key={key} role="cell" data-timing={key} className={cn(SPEED, 'flex flex-col gap-2')}>
                  {parts.map((p) => {
                    const speed = row.speeds.find((s) => s.cli === p.cli)
                    const said = speed ? speedText(speed, key, nameOf(p.cli)) : { text: 'n/a', hint: `${nameOf(p.cli)}: not timed`, known: false }
                    return <span key={p.cli} className="flex h-6 items-center"><Short hint={said.hint} muted={!said.known}>{said.text}</Short></span>
                  })}
                </span>
              ))}
              <span role="cell" className={LAST}>
                {row.lastAt !== null && <Short icon={<Clock />} hint={`Last used ${when.format(row.lastAt)}`}>{age(row.lastAt, now.getTime())}</Short>}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
