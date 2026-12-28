import { useMemo, type ReactNode } from 'react'
import { Activity, Bot, ChartColumn, FileText, Gauge, HardDrive, Inbox, Plug, RotateCw, Scale, Webhook, Zap, type LucideIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/page-header'
import { GROUP_TITLE } from '../equipment/cells'
import type { Loadout } from '../loadout'
import { useMcp } from '../mcp/use-mcp'
import type { PageKey } from '../pages'
import { useRules } from '../rules/use-rules'
import { howCounts } from './how-counts'

// `count` is left out where it is not known. Without `onOpen` SpaceVibe has no page for it.
function Tile({ icon: Icon, name, count, text, onOpen }: { icon: LucideIcon; name: string; count?: number | null; text: string; onOpen?: () => void }) {
  const Box = onOpen ? 'button' : 'div'
  return (
    <Box
      {...(onOpen && { type: 'button' as const, onClick: onOpen })}
      className={cn('flex min-w-40 flex-1 flex-col gap-1 rounded-xl border px-4 py-3 text-left', onOpen ? 'bg-card transition-colors duration-75 outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-ring' : 'border-dashed border-input')}
    >
      <span className="flex items-center gap-2">
        <Icon className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden />
        <span className="font-medium">{name}</span>
        {typeof count === 'number' && <span className="text-muted-foreground tabular-nums">{count}</span>}
      </span>
      <span className="text-xs text-muted-foreground">{text}</span>
    </Box>
  )
}

function Step({ n, title, who, last = false, children }: { n: number; title: string; who: string; last?: boolean; children: ReactNode }) {
  return (
    <li className="relative flex gap-4">
      {!last && <span className="absolute top-10 -bottom-6 left-3.5 w-px bg-input" aria-hidden />}
      <span className="mt-3 grid size-7 shrink-0 place-items-center rounded-full border border-input text-xs tabular-nums" aria-hidden>{n}</span>
      <span className="flex w-40 shrink-0 flex-col pt-3 @[800px]/how:w-52">
        <span className="font-medium">{title}</span>
        <span className="text-xs text-muted-foreground">{who}</span>
      </span>
      <div className="flex min-w-0 flex-1 flex-wrap gap-3">{children}</div>
    </li>
  )
}

// How Agents Work (GD1): the way of one task through an agent, and which page of SpaceVibe acts on which step.
export function HowPage({ loadout, findings, home, onOpen }: { loadout: Loadout; findings: number; home: string | null; onOpen: (page: PageKey) => void }) {
  const mcp = useMcp(loadout)
  const rules = useRules(loadout)
  const claudeOff = loadout.off.some((a) => a.id === 'claude')
  // With every agent off the lists are empty because SpaceVibe does not show them, which is not a 0.
  const allOff = loadout.registry.length === 0 && loadout.off.length > 0
  const counts = useMemo(
    () => (allOff ? howCounts(null, [], null, null, home) : howCounts(loadout.rows, loadout.registry, mcp.data, claudeOff ? null : rules.snapshots, home)),
    [loadout.rows, loadout.registry, mcp.data, rules.snapshots, claudeOff, allOff, home],
  )
  const error = loadout.loadError ?? mcp.error ?? rules.error
  const tryAgain = () => void Promise.all([loadout.reload(), mcp.reload(), rules.reload()])
  const hooks = () => onOpen('hooks')
  return (
    <>
      <PageHeader page="how" />
      <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-6 pb-8">
        <div className="@container/how mx-auto flex w-full max-w-260 flex-col gap-5">
          <div className="flex flex-col gap-1">
            <h1 className="text-xl font-medium">What happens when you give an agent a task</h1>
            <p className="text-muted-foreground">The model decides what to do. The agent, such as Claude Code, does it and keeps the limits you set.</p>
          </div>
          {error && (
            <div className="flex items-center justify-between gap-4 rounded-xl border bg-card px-4 py-3" role="status">
              <p className="min-w-0 text-xs text-muted-foreground">The figures may be missing or old. {error}</p>
              <Button variant="outline" onClick={tryAgain}>Try Again</Button>
            </div>
          )}
          <ol className="flex flex-col gap-3">
            <Step n={1} title="You send a task" who="The agent loads what applies">
              <Tile icon={FileText} name="CLAUDE.md, AGENTS.md" text="Your standing instructions. SpaceVibe does not show them." />
              <Tile icon={Webhook} name="Hooks at the start" count={counts.hooks.start} text="When a session starts or you send a prompt" onOpen={hooks} />
            </Step>
            <Step n={2} title="The model picks a step" who="It decides what to use">
              <Tile icon={Zap} name="Skills" count={counts.skills} text="How to do one kind of task" onOpen={() => onOpen('skills')} />
              <Tile icon={Bot} name="Subagents" count={counts.subagents} text="Helpers with their own context" onOpen={() => onOpen('subagents')} />
              <Tile icon={Plug} name="MCP servers" count={counts.mcp} text="Tools from other apps" onOpen={() => onOpen('mcp')} />
            </Step>
            <Step n={3} title="The step is checked" who="The agent enforces">
              <Tile icon={Webhook} name="Hooks before a tool" count={counts.hooks.before} text="Your own script, and it can block" onOpen={hooks} />
              <Tile icon={Scale} name="Rules" count={counts.rules} text="Allow, ask you first, or deny" onOpen={() => onOpen('rules')} />
            </Step>
            <Step n={4} title="The step runs" who="The agent does it">
              <Tile icon={Webhook} name="Hooks after a tool" count={counts.hooks.after} text="Such as formatting the file" onOpen={hooks} />
              <p className="flex min-w-40 flex-1 items-center gap-2 border border-transparent px-4 text-muted-foreground">
                <RotateCw className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
                Back to 2 until the task is done
              </p>
            </Step>
            <Step n={5} title="You get the reply" who="The turn ends" last>
              <Tile icon={Webhook} name="Hooks at the end" count={counts.hooks.end} text="Such as a notification" onOpen={hooks} />
              <span className="min-w-40 flex-1 border border-transparent px-4" aria-hidden />
            </Step>
          </ol>
          <section className="flex flex-col gap-3" aria-labelledby="how-more">
            <h2 id="how-more" className={GROUP_TITLE}>Also in SpaceVibe</h2>
            <div className="flex flex-wrap gap-3">
              <Tile icon={Inbox} name="Inbox" count={findings || null} text="What needs a look" onOpen={() => onOpen('inbox')} />
              <Tile icon={Gauge} name="Limits" text="How much you have left" onOpen={() => onOpen('limits')} />
              <Tile icon={ChartColumn} name="Usage" text="Tokens and cost so far" onOpen={() => onOpen('usage')} />
              <Tile icon={Activity} name="Activity" text="Sessions running now" onOpen={() => onOpen('activity')} />
              <Tile icon={HardDrive} name="Storage" text="Old logs and caches" onOpen={() => onOpen('storage')} />
            </div>
          </section>
        </div>
      </div>
    </>
  )
}
