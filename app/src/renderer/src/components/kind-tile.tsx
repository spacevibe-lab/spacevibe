import type { MouseEvent } from 'react'
import { Activity, Bot, Gauge, HardDrive, Scale, SquareTerminal, Webhook, Zap, type LucideIcon } from 'lucide-react'
import { cn } from 'cn'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

const GREY = 'bg-tile text-muted-foreground'
const KINDS = {
  hook: { icon: Webhook, word: 'Hook', look: 'bg-kind-hook/15 text-kind-hook' },
  rule: { icon: Scale, word: 'Rule', look: 'bg-kind-rule/15 text-kind-rule' },
  skill: { icon: Zap, word: 'Skill', look: 'bg-kind-skill/15 text-kind-skill' },
  agent: { icon: Bot, word: 'Subagent', look: 'bg-kind-subagent/15 text-kind-subagent' },
  session: { icon: Activity, word: 'Session', look: GREY },
  limit: { icon: Gauge, word: 'Limit', look: GREY },
  storage: { icon: HardDrive, word: 'Storage', look: GREY },
  command: { icon: SquareTerminal, word: 'Command', look: GREY },
} satisfies Record<string, { icon: LucideIcon; word: string; look: string }>
export type TileKind = keyof typeof KINDS
const TILE = 'grid size-8 shrink-0 place-items-center rounded-lg'
export const kindIcon = (kind: TileKind): LucideIcon => KINDS[kind].icon

// What a row is about, in a list that mixes kinds (LB11): a colour for each kind of setup, grey for the rest, and the word
// in a hint, because a colour alone says nothing. `onClick` is for a row whose click belongs to a button under the tile.
export function KindTile({ kind, className, onClick }: { kind: TileKind; className?: string; onClick?: (e: MouseEvent<HTMLElement>) => void }) {
  const { icon: Icon, word, look } = KINDS[kind]
  return (
    <Tooltip>
      <TooltipTrigger render={<span role="img" aria-label={word} className={cn(TILE, look, className)} onClick={onClick} />}>
        <Icon className="size-4" strokeWidth={1.75} aria-hidden />
      </TooltipTrigger>
      {/* On the free side: above it, the hint would cover the name of the group. */}
      <TooltipContent side="left">{word}</TooltipContent>
    </Tooltip>
  )
}

// The coloured kinds with their names, for a page's How It Works panel: the one place a keyboard finds them too.
export const KindKey = () => (
  <ul className="grid grid-cols-2 gap-3">
    {(['hook', 'rule', 'skill', 'agent'] as const).map((kind) => {
      const { icon: Icon, word, look } = KINDS[kind]
      return (
        <li key={kind} className="flex items-center gap-3">
          <span className={cn(TILE, look)} aria-hidden>
            <Icon className="size-4" strokeWidth={1.75} />
          </span>
          {word}
        </li>
      )
    })}
  </ul>
)
