// "How It Works" on a page: a button beside the title that opens a panel in the place of the detail panel (GD2). The parts
// below are what every page's guide is made of.
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { BookOpen, ChevronRight, type LucideIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { PanelFrame } from '../equipment/PanelFrame'
import type { PageKey } from '../pages'

export interface GuideState {
  open: boolean
  button: RefObject<HTMLButtonElement | null>
  toggle(): void
  close(): void
}

// One panel at a time: a selected row closes the guide, and opening the guide lets go of the row.
export function useGuide(rowOpen = false, closeRow: () => void = () => {}): GuideState {
  const [wanted, setWanted] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (rowOpen) setWanted(false)
  }, [rowOpen])
  const open = wanted && !rowOpen
  return {
    open,
    button,
    toggle: () => {
      if (!open) closeRow()
      setWanted(!open)
    },
    close: () => {
      setWanted(false)
      button.current?.focus({ preventScroll: true })
    },
  }
}

export function GuideButton({ guide }: { guide: GuideState }) {
  return (
    <Button ref={guide.button} variant="ghost" aria-expanded={guide.open} onClick={guide.toggle}>
      <BookOpen className="size-3.5" strokeWidth={1.75} />
      How It Works
    </Button>
  )
}

export function GuidePanel({ guide, name, children }: { guide: GuideState; name: string; children: ReactNode }) {
  const inside = useRef<HTMLDivElement>(null)
  // The panel is far from its button by Tab, so it takes the focus; closing gives it back.
  useEffect(() => inside.current?.closest('aside')?.focus({ preventScroll: true }), [])
  return (
    <>
      <div className="absolute inset-0 z-20 bg-scrim @[920px]:hidden" aria-hidden onClick={guide.close} />
      <PanelFrame name={name} busy={false} onClose={guide.close}>
        <div ref={inside} className="flex flex-col gap-6">{children}</div>
      </PanelFrame>
    </>
  )
}

// The body of a page that has no row panel: its content, and the guide beside it.
export function GuidedPage({ panel, children }: { panel: ReactNode; children: ReactNode }) {
  return (
    <div className="@container relative flex min-h-0 flex-1">
      <div className="min-w-0 flex-1 overflow-y-auto px-6 pt-6 pb-8">
        <div className="mx-auto flex w-full max-w-260 flex-col gap-5">{children}</div>
      </div>
      {panel}
    </div>
  )
}

// What each page's guide is given.
export interface GuideProps {
  guide: GuideState
  onOpen: (page: PageKey) => void
}

export const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="flex flex-col gap-2.5">
    <h3 className="font-medium">{title}</h3>
    {children}
  </section>
)

export const Quiet = ({ children }: { children: ReactNode }) => <p className="text-xs text-muted-foreground">{children}</p>

export const Mono = ({ children, className }: { children: ReactNode; className?: string }) => <span className={cn('font-mono text-xs', className)}>{children}</span>

// The icon of a stop: solid where the page's own item acts, plain where something else happens.
export const StopIcon = ({ icon: Icon, solid = false, className }: { icon: LucideIcon; solid?: boolean; className?: string }) => (
  <span className={cn('grid size-6 place-items-center rounded-md', solid ? 'bg-foreground text-background' : 'text-muted-foreground')}>
    <Icon className={cn('size-3.5', className)} strokeWidth={1.75} />
  </span>
)

// One stop of an example, on a line drawn from top to bottom. The example ends at the `current` one; the `skipped` ones
// are not reached.
export function Stop({ icon, title, text, state, last = false }: { icon: ReactNode; title: ReactNode; text: ReactNode; state?: 'current' | 'skipped'; last?: boolean }) {
  return (
    <li className={cn('relative flex items-start gap-3 rounded-xl px-2.5 py-2', state === 'current' && 'bg-card ring-1 ring-tile-line ring-inset')}>
      {!last && <span className="absolute top-9 -bottom-1 left-[21.5px] w-px bg-input" aria-hidden />}
      <span className={cn('grid size-6 shrink-0 place-items-center', state === 'skipped' && 'opacity-50')} aria-hidden>{icon}</span>
      <span className="flex min-w-0 flex-col">
        <span className={cn('leading-6', state === 'skipped' && 'text-muted-foreground')}>{title}</span>
        <span className="text-xs text-muted-foreground">{text}</span>
      </span>
    </li>
  )
}

// A line of the page taken apart: each piece over what it says.
export const Pieces = ({ pieces }: { pieces: [code: string, says: string][] }) => (
  <dl className="flex divide-x overflow-hidden rounded-xl border bg-card">
    {pieces.map(([code, says]) => (
      <div key={code} className="flex min-w-0 flex-1 flex-col gap-1 px-3 py-2.5">
        <dt className="truncate font-mono text-xs">{code}</dt>
        <dd className="text-xs text-muted-foreground">{says}</dd>
      </div>
    ))}
  </dl>
)

// What a person may look for here and find somewhere else.
export function Elsewhere({ icon: Icon, title, text, onOpen }: { icon: LucideIcon; title: string; text: string; onOpen?: () => void }) {
  const Row = onOpen ? 'button' : 'div'
  return (
    <Row
      {...(onOpen && { type: 'button' as const, onClick: onOpen })}
      className={cn('-mx-2 flex items-start gap-3 rounded-lg px-2 py-1 text-left', onOpen && 'transition-colors duration-75 outline-none hover:bg-card focus-visible:ring-2 focus-visible:ring-ring')}
    >
      <span className="grid size-6 shrink-0 place-items-center rounded-md bg-tile text-muted-foreground" aria-hidden>
        <Icon className="size-3.5" strokeWidth={1.75} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="leading-6">{title}</span>
        <span className="text-xs text-muted-foreground">{text}</span>
      </span>
      {onOpen && <ChevronRight className="mt-1.5 size-3.5 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden />}
    </Row>
  )
}
