// Picking several rows of a list to change them in one write, the same on every page that offers it (BL-SKILLS-14).
import { useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { ListChecks, Plus, Trash2 } from 'lucide-react'
import { AgentMark } from '@/components/agent-mark'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Chip } from '@/components/ui/chip'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import type { AddChoice } from './batch'

export interface Selection<R> {
  on: boolean
  rows: R[] // the ticked rows the filter shows, in the order of the list
  hidden: number // ticked rows the filter hides: a write leaves them out, and they come back with the filter
  cursor: string | null // the row the keys are on
  can: (row: R) => boolean
  has: (row: R) => boolean
  every: boolean // each row that can be ticked is
  toggleAll: () => void
  start: () => void
  stop: () => void
  clear: () => void
  drop: (rows: R[]) => void // unticks the rows a write took; the others stay ticked
  any: boolean // the page shows a row that can be ticked
  onClick: (row: R, e: MouseEvent) => void
  onKeyDown: (e: KeyboardEvent<HTMLElement>) => void
}

const rowOf = (key: string) => document.querySelector<HTMLElement>(`[role="option"][data-row="${CSS.escape(key)}"]`)

// `shown` are the rows on the page, `all` every row there is, so that a tick goes with its row. `can` says which of them a write could
// change. `onStart` closes the panel, because a click no longer opens it.
export function useSelection<R extends { key: string }>(shown: R[], all: R[], can: (row: R) => boolean, onStart: () => void): Selection<R> {
  const [on, setOn] = useState(false)
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set())
  const [at, setAt] = useState<string | null>(null)
  const from = useRef<string | null>(null) // the row a Shift-click reaches from

  const pickable = shown.filter(can)
  const rows = pickable.filter((r) => ticked.has(r.key))
  const cursor = (shown.find((r) => r.key === at) ?? shown[0])?.key ?? null
  const every = pickable.length > 0 && rows.length === pickable.length
  const set = (keys: string[], to: boolean) =>
    setTicked((old) => {
      const next = new Set(old)
      for (const key of keys) to ? next.add(key) : next.delete(key)
      return next
    })
  const toggle = (row: R) => {
    from.current = row.key
    if (can(row)) set([row.key], !ticked.has(row.key))
  }
  const toggleAll = () => set(pickable.map((r) => r.key), !every)
  const stop = () => {
    setOn(false)
    setTicked(new Set())
  }

  return {
    on,
    rows,
    hidden: all.filter((r) => ticked.has(r.key) && can(r)).length - rows.length,
    cursor,
    can,
    has: (row) => ticked.has(row.key) && can(row),
    every,
    toggleAll,
    start: () => {
      setOn(true)
      setAt(null)
      from.current = null
      onStart()
    },
    stop,
    clear: () => setTicked(new Set()),
    drop: (rows) => set(rows.map((r) => r.key), false),
    any: pickable.length > 0,
    onClick: (row, e) => {
      setAt(row.key)
      const start = shown.findIndex((r) => r.key === from.current)
      if (!e.shiftKey || start < 0) return toggle(row)
      const end = shown.indexOf(row)
      set(shown.slice(Math.min(start, end), Math.max(start, end) + 1).filter(can).map((r) => r.key), true)
    },
    onKeyDown: (e) => {
      // A list the keys came to by Tab starts at its own first row.
      const here = cursor !== null && rowOf(cursor)?.closest('[role="listbox"]') === e.currentTarget
      const key = here ? cursor : e.currentTarget.querySelector<HTMLElement>('[data-row]')?.dataset.row
      const i = shown.findIndex((r) => r.key === key)
      const to = { ArrowDown: Math.min(i + 1, shown.length - 1), ArrowUp: Math.max(i - 1, 0), Home: 0, End: shown.length - 1 }[e.key]
      if (e.key === 'Escape') stop()
      else if (e.key === 'a' && (e.metaKey || e.ctrlKey)) toggleAll()
      else if (e.key === ' ' || e.key === 'Enter') {
        setAt(shown[i].key)
        toggle(shown[i])
      } else if (to !== undefined) {
        setAt(shown[to].key)
        const next = rowOf(shown[to].key)
        next?.scrollIntoView({ block: 'nearest' })
        const list = next?.closest<HTMLElement>('[role="listbox"]') // each file on Rules has its own
        if (list !== e.currentTarget) list?.focus({ preventScroll: true })
      } else return
      e.preventDefault()
    },
  }
}

// Turns picking on and off, beside the filter over the list.
export function SelectChip({ selection }: { selection: Pick<Selection<unknown>, 'on' | 'start' | 'stop'> }) {
  return (
    <Chip size="lg" data-select pressed={selection.on} onClick={selection.on ? selection.stop : selection.start}>
      <ListChecks strokeWidth={1.75} aria-hidden />
      Select
    </Chip>
  )
}

// The tick at the head of a row. The row is the control: a click anywhere on it, or Space, sets the tick.
export function RowTick<R>({ selection, row }: { selection: Selection<R>; row: R }) {
  return <Checkbox role="presentation" tabIndex={-1} aria-hidden className="pointer-events-none" checked={selection.has(row)} disabled={!selection.can(row)} />
}

// In the header of the list: ticks every row the filter shows.
export function AllTick<R>({ selection, noun }: { selection: Selection<R>; noun: string }) {
  return <Checkbox aria-label={`Select every ${noun} shown`} checked={selection.every} indeterminate={selection.rows.length > 0 && !selection.every} onCheckedChange={selection.toggleAll} />
}

// What can be done with the ticked rows. It stays at the bottom of the window while the list scrolls under it, and stands
// there from the start, so that the first tick moves nothing. Its top is under a toast's lower edge, so neither covers the other.
export function SelectionBar<R>({ selection, noun, children }: { selection: Selection<R>; noun: string; children: ReactNode }) {
  const { rows, hidden } = selection
  // Done goes away with the bar, so the focus goes back to what opened it.
  const done = () => {
    selection.stop()
    document.querySelector<HTMLElement>('[data-select]')?.focus()
  }
  // Clear goes away too: on to the list, where the next tick is set.
  const clear = () => {
    selection.clear()
    const to = document.querySelector<HTMLElement>('main [role="listbox"]') ?? document.querySelector<HTMLElement>('[data-select]')
    to?.focus({ preventScroll: true })
  }
  return (
    <section aria-label="Selection" className="sticky -bottom-4 z-10 mt-auto -mb-4 flex min-h-12 flex-wrap items-center gap-2 rounded-xl border bg-float px-3 py-2 shadow-2xl backdrop-blur-md">
      <p className="flex min-w-0 flex-1 items-center gap-2 whitespace-nowrap tabular-nums" role="status">
        {rows.length > 0 ? `${rows.length} selected` : <span className="text-muted-foreground">{selection.any ? `Click a ${noun} to select it` : `No ${noun} here to select`}</span>}
        {hidden > 0 && <span className="truncate text-muted-foreground">{hidden} more hidden by the filter</span>}
      </p>
      {rows.length + hidden > 0 && <Button variant="ghost" onClick={clear}>Clear</Button>}
      {children}
      <Button variant="ghost" onClick={done}>Done</Button>
    </section>
  )
}

const list = new Intl.ListFormat('en', { type: 'conjunction' })

// "3 of 5" where some of the ticked rows cannot take part.
export const ofTicked = (n: number, all: number) => (n === all ? String(n) : `${n} of ${all}`)

const noteOf = ({ ids, also, drops, note }: AddChoice) =>
  ids.length === 0 ? note : [also.length > 0 && `${list.format(also)} ${also.length === 1 ? 'reads' : 'read'} it too`, drops && `Drops some fields, such as ${drops}`].filter(Boolean).join(' · ')

// Gives the ticked rows to an agent at once, as the "+" on a logo does. One button where there is one agent and nothing to say
// about it; the menu opens also when nothing can be added, because it says why.
export function AddMenu({ choices, all, busy, onAdd }: { choices: AddChoice[]; all: number; busy: boolean; onAdd: (choice: AddChoice) => void }) {
  if (choices.length === 1 && (all === 0 || !noteOf(choices[0]))) {
    const [only] = choices
    return (
      <Button variant="outline" focusableWhenDisabled disabled={busy || only.ids.length === 0} onClick={(e) => e.detail < 2 && onAdd(only)}>
        <Plus className="size-3.5" strokeWidth={1.75} />
        {['Add', only.ids.length > 0 && only.ids.length < all && ofTicked(only.ids.length, all), 'to', only.agent.name].filter(Boolean).join(' ')}
      </Button>
    )
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" focusableWhenDisabled disabled={busy || all === 0}><Plus className="size-3.5" strokeWidth={1.75} />Add to…</Button>} />
      <DropdownMenuContent align="end" side="top" className="w-auto min-w-52">
        {choices.map((choice) => {
          const { agent, ids } = choice
          const note = noteOf(choice)
          return (
            <DropdownMenuItem key={agent.id} disabled={ids.length === 0} onClick={() => onAdd(choice)}>
              <AgentMark id={agent.id} name={agent.name} />
              <span className="flex flex-col">
                {agent.name}
                {note && <span className="text-xs text-muted-foreground">{note}</span>}
              </span>
              {ids.length > 0 && <span className="ml-auto pl-4 text-muted-foreground tabular-nums">{ofTicked(ids.length, all)}</span>}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function RemoveButton({ count, all, busy, onClick }: { count: number; all: number; busy: boolean; onClick: () => void }) {
  return (
    <Button variant="outline" focusableWhenDisabled disabled={busy || count === 0} onClick={onClick}>
      <Trash2 className="size-3.5" strokeWidth={1.75} />
      Remove{count > 0 && count < all ? ` ${ofTicked(count, all)}` : ''}…
    </Button>
  )
}
