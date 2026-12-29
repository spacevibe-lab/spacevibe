import { memo, useEffect, useRef, type KeyboardEvent } from 'react'
import { ArrowDown, ArrowUp, ChevronRight, Trash2 } from 'lucide-react'
import { cn } from 'cn'
import { AgentStrip } from './AgentTile'
import { ACTIONS, COLUMN, GROUP_TITLE, LastUsedCell, pickRow, ReadOnlyLock, ROW, ROW_ACTIONS, RowAction, SessionsCell, useOf } from './cells'
import { canRemove, lastUsed, logoPlaces, sourceOf, type Group, type ItemRow, type Slot, type Sort } from './item-rows'
import { AllTick, RowTick, type Selection } from './selection'
import { SourceIcon } from './SourceIcon'
import type { KindWords } from './kind-words'
import { useCursor } from './use-cursor'
import { useSteady } from './use-steady'

export function SortHeader({ label, title, to, sort, onSort }: {
  label: string
  title?: string // what the order goes by, when the label does not say it
  to: Sort // the first click's order
  sort: Sort
  onSort: (s: Sort) => void
}) {
  const on = sort.by === to.by
  const Arrow = sort.dir === 'asc' ? ArrowUp : ArrowDown
  return (
    <button
      type="button"
      title={title}
      aria-label={`Sort by ${label}${on ? (sort.dir === 'asc' ? ', ascending' : ', descending') : ''}`}
      className={cn('-my-1 inline-flex h-6 max-w-full min-w-6 items-center gap-1 rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring', on && 'text-foreground')}
      onClick={() => onSort(on ? { ...sort, dir: sort.dir === 'asc' ? 'desc' : 'asc' } : to)}
    >
      <span className="truncate">{label}</span>
      {on && <Arrow className="size-3 shrink-0" strokeWidth={1.75} aria-hidden />}
    </button>
  )
}

// What stands in a row. Memoized, because a list can hold hundreds and each has many hints and icons: a selection, a typed
// letter or the clock draws only the rows it changes. So every prop has to stay the same between draws, handlers included.
const ItemCells = memo(function ItemCells({ row, picking, words, now, busy, onToggle, onRemove }: {
  row: ItemRow
  picking: boolean // rows are being picked, so a row offers no click of its own
  words: KindWords
  now: Date
  busy: boolean
  onToggle: (row: ItemRow, slot: Slot) => void
  onRemove: (row: ItemRow) => void
}) {
  const from = row.readOnly === 'plugin' ? words.plugin(row.owner) : row.project?.split('/').at(-1)
  return (
    <>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex items-center gap-1.5">
          <span className="truncate font-medium" title={row.name}>{row.name}</span>
          {row.readOnly && <ReadOnlyLock hint={words.readOnly(row.readOnly)} />}
        </span>
        <span className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
          {from && <SourceIcon source={sourceOf(row)} className="size-3" />}
          <span className="truncate" title={row.description}>{[from, row.description].filter(Boolean).join(' · ')}</span>
        </span>
      </span>
      <span className={cn('flex shrink-0', picking && 'pointer-events-none')}>
        <AgentStrip slots={row.slots} item={row.name} busy={busy} stateOf={useOf} onToggle={(s) => onToggle(row, s)} />
      </span>
      <SessionsCell row={row} />
      <LastUsedCell used={lastUsed(row, now)} verb="used" now={now} />
      {picking ? <span className={cn(ACTIONS, 'w-14')} /> : (
        <span className={cn(ACTIONS, 'w-14', ROW_ACTIONS)}>
          {canRemove(row) && <RowAction label={`Remove ${row.name}…`} hint="Remove…" icon={<Trash2 />} busy={busy} onClick={() => onRemove(row)} />}
          <ChevronRight className="size-3.5" strokeWidth={1.75} aria-hidden />
        </span>
      )}
    </>
  )
})

export function ItemList({ words, groups, sizes, selected, selection, sort, now, busy, onSort, onSelect, onToggle, onRemove }: {
  words: KindWords
  groups: Group[]
  sizes: Map<Group['id'], number> // how many rows belong in each group now, also while one that left it keeps its place
  selected: string | null
  selection: Selection<ItemRow>
  sort: Sort
  now: Date
  busy: boolean
  onSort: (s: Sort) => void
  onSelect: (key: string | null) => void
  onToggle: (row: ItemRow, slot: Slot) => void
  onRemove: (row: ItemRow) => void
}) {
  const toggle = useSteady(onToggle)
  const remove = useSteady(onRemove)
  const listRef = useRef<HTMLDivElement>(null)
  const rows = groups.flatMap((g) => g.rows)
  const picking = selection.on
  const at = rows.findIndex((r) => r.key === selected)
  const place = useCursor(rows.map((r) => r.key), picking ? selection.at : selected)
  const cursor = picking ? rows.findIndex((r) => r.key === selection.cursor) : place

  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [selected])

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.target !== e.currentTarget && (e.key === 'Enter' || e.key === ' ')) return // they press the button in the row
    const to = { ArrowDown: at < 0 ? cursor : Math.min(at + 1, rows.length - 1), ArrowUp: at < 0 ? cursor : Math.max(at - 1, 0), Enter: cursor, ' ': cursor, Home: 0, End: rows.length - 1 }[e.key]
    if (e.key === 'Escape') onSelect(null)
    if (to === undefined) return
    e.preventDefault()
    onSelect(rows[to].key)
  }

  return (
    <div className="@container/list">
      <div className="flex h-9 items-center gap-4 border-b px-3 text-xs text-muted-foreground">
        {picking && <AllTick selection={selection} noun={words.one} />}
        <span className="min-w-0 flex-1">
          <SortHeader label={words.column} to={{ by: 'name', dir: 'asc' }} sort={sort} onSort={onSort} />
        </span>
        <span className="shrink-0" style={{ width: logoPlaces(rows[0]?.slots.length ?? 0).width }}>Agents</span>
        <span className={COLUMN.sessions}>
          <SortHeader label="Sessions" title="Sessions of all agents together" to={{ by: 'sessions', dir: 'desc' }} sort={sort} onSort={onSort} />
        </span>
        <span className={COLUMN.used}>
          <SortHeader label="Last used" to={{ by: 'lastUsed', dir: 'desc' }} sort={sort} onSort={onSort} />
        </span>
        <span className={cn(ACTIONS, 'w-14')} />
      </div>
      <div
        ref={listRef}
        role="listbox"
        aria-label={`${words.column}s`}
        aria-multiselectable={picking || undefined}
        tabIndex={0}
        aria-activedescendant={cursor >= 0 ? `row-${cursor}` : undefined}
        className="group/listbox flex flex-col gap-6 rounded-xl pt-4 outline-none"
        onKeyDown={picking ? selection.onKeyDown : onKeyDown}
      >
        {groups.map((group) => (
          <div key={group.title} role="group" aria-label={group.title}>
            <div className="flex items-baseline gap-2 px-3 pb-1.5" aria-hidden>
              <span className={GROUP_TITLE}>{group.title}</span>
              <span className="text-muted-foreground tabular-nums">{sizes.get(group.id) ?? 0}</span>
            </div>
            {group.rows.map((row) => {
              const i = rows.indexOf(row)
              return (
                <div
                  key={row.key}
                  id={`row-${i}`}
                  role="option"
                  aria-selected={picking ? selection.has(row) : i === at}
                  aria-disabled={(picking && !selection.can(row)) || undefined}
                  data-name={row.name}
                  data-row={row.key}
                  className={picking ? pickRow(i === cursor) : cn(ROW, i === cursor && 'group-focus-visible/listbox:ring-2 group-focus-visible/listbox:ring-ring')}
                  // Opening the panel can move the list, so the second click of a double click may land on another row.
                  onClick={(e) => (picking ? selection.onClick(row, e) : e.detail < 2 && onSelect(row.key))}
                >
                  {picking && <RowTick selection={selection} row={row} />}
                  <ItemCells row={row} picking={picking} words={words} now={now} busy={busy} onToggle={toggle} onRemove={remove} />
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
