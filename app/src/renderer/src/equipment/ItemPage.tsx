import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarPlus, Clock, Search } from 'lucide-react'
import { AgentMark } from '@/components/agent-mark'
import { PageHeader } from '@/components/page-header'
import { Chip } from '@/components/ui/chip'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import type { ItemKind } from '@shared/wire'
import { GuideButton, useGuide } from '../guide/Guide'
import type { Loadout } from '../loadout'
import type { PageKey } from '../pages'
import { addChoices, rowNames, type BatchRemoval } from './batch'
import { DetailPanel } from './DetailPanel'
import { ItemList } from './ItemList'
import { MetricTabs, type Metric } from './MetricTabs'
import { dayText, NoMatch, Note, Notices, Origin, PageTitle, problemsOf } from './page-parts'
import { RemoveDialog } from './RemoveDialog'
import { RemoveManyDialog } from './RemoveManyDialog'
import { AddMenu, RemoveButton, SelectChip, SelectionBar, useSelection } from './selection'
import { allCopies, buildItemRows, canRemove, countFilters, filterRows, groupRows, holdGroups, holds, measuredCount, planRemoval, shortPath, sortRows, type Copies, type Filter, type Group, type ItemRow, type Slot, type Sort, type Source } from './item-rows'
import { KIND_WORDS } from './kind-words'
import { SOURCES, SourceIcon } from './SourceIcon'
import { SkillsGuide } from './SkillsGuide'
import { SubagentsGuide } from './SubagentsGuide'
import { useHands } from './use-hands'

const NO_COPIES: Copies = { members: [], on: new Map(), folders: new Set(), off: new Map() }

// The page of one kind of equipment: its list, filters, detail panel and writes. App gives each kind its own `key`, so a
// filter or a selection never carries over from one page to the other.
export function ItemPage({ kind, start, loadout, now, home, onOpen }: { kind: ItemKind; start?: Filter; loadout: Loadout; now: Date; home: string | null; onOpen: (page: PageKey) => void }) {
  const words = KIND_WORDS[kind]
  const [filter, setFilter] = useState<Filter>(start ?? { kind: 'all' })
  const [source, setSource] = useState<Source | null>(null)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [removing, setRemoving] = useState<{ key: string; agents: string[] } | null>(null) // the row the dialog was opened for

  const scanFailed = loadout.scanError !== null && !loadout.scanning
  const all = useMemo(
    () => (loadout.rows ? buildItemRows(loadout.rows, loadout.registry, kind, scanFailed) : []),
    [loadout.rows, loadout.registry, kind, scanFailed],
  )
  // The strip, the menu and the field narrow the list together (LB10). A figure counts in the place that is picked, and the
  // menu in the figure that is picked, so each is the number of rows a click on it lists.
  const within = useMemo(() => (source ? filterRows(all, { kind: 'from', source }, '', now) : all), [all, source, now])
  const totals = useMemo(() => countFilters(all, now), [all, now])
  const counts = useMemo(() => countFilters(within, now), [within, now])
  // Until the person picks an order: the most used first, all agents together, once the logs are scanned.
  const byUse = loadout.rows?.usage === 'ready'
  const newOrder = useMemo((): Sort => sort ?? (byUse ? { by: 'sessions', dir: 'desc' } : { by: 'name', dir: 'asc' }), [sort, byUse])
  const newGroups = useMemo(() => groupRows(sortRows(filterRows(within, filter, query, now), newOrder, now)), [within, filter, query, newOrder, now])
  // While a hand is on the list, only what the person picks (a filter, a word, an order) may move its rows.
  const { track, left, holding } = useHands()
  const view = JSON.stringify([filter, source, query, sort])
  const shown = useRef<{ view: string; order: Sort; groups: Group[] } | null>(null)
  const { order, groups } = useMemo(() => {
    const last = shown.current
    const held = last?.view === view && holding() ? holdGroups(last.groups, newGroups, all) : []
    return last && held.length > 0 ? { order: last.order, groups: held } : { order: newOrder, groups: newGroups }
    // `left` stands for what `holding` reads
  }, [left, holding, view, newOrder, newGroups, all])
  useEffect(() => {
    shown.current = { view, order, groups }
  }, [view, order, groups])
  const sizes = useMemo(() => new Map(newGroups.map((g) => [g.id, g.rows.length])), [newGroups])
  const rows = useMemo(() => groups.flatMap((g) => g.rows), [groups])
  const copies = useMemo(() => (loadout.rows ? allCopies(loadout.rows) : NO_COPIES), [loadout.rows])
  // The panel stays on a row that a write took out of the filter; a filter picked later that hides the row closes it.
  const seenIn = useRef<string | null>(null)
  const listed = rows.some((r) => r.key === selected)
  const filtered = JSON.stringify([filter, source, query])
  useEffect(() => {
    if (listed) seenIn.current = filtered
    else if (seenIn.current !== filtered) seenIn.current = null // back in the first filter, it must not open by itself
  }, [listed, filtered])
  const row = (listed || seenIn.current === filtered ? all.find((r) => r.key === selected) : null) ?? null
  const guide = useGuide(row !== null, () => setSelected(null))
  const Guide = kind === 'skill' ? SkillsGuide : SubagentsGuide
  const removals = row?.slots.filter(holds).map((s) => planRemoval(row, copies, [s.agent.id]).blocked) ?? []
  const removeBlocked = removals.includes(null) ? null : (removals[0] ?? 'no agent has it')
  // The item can go away under an open dialog; the dialog must not come back later, or for another item. A row that only
  // left the filter keeps its dialog.
  const dialogRow = all.find((r) => r.key === removing?.key) ?? null
  useEffect(() => {
    if (removing && !dialogRow) setRemoving(null)
  }, [removing, dialogRow])

  const [removingMany, setRemovingMany] = useState(false)
  const selection = useSelection(rows, all, (r) => canRemove(r) || r.slots.some((s) => s.toggle.does === 'copy'), () => setSelected(null))
  const removable = selection.rows.filter(canRemove)
  const adds = addChoices(selection.rows, totals.agents.map((c) => c.agent))
  const askMany = removingMany && removable.length > 0
  useEffect(() => {
    if (removingMany && !askMany) setRemovingMany(false)
  }, [removingMany, askMany])

  const short = (path: string) => shortPath(path, home)
  const problems = problemsOf(loadout)

  const windows = Object.values(loadout.usage?.windows ?? {})
  const oldest = windows.map((w) => w.oldest).filter((d) => d !== null).sort()[0]
  const since = oldest ? dayText(oldest) : null
  const sessions = Object.values(loadout.usage?.sessions ?? {}).reduce((a, b) => a + b, 0)
  const origin = !loadout.usage
    ? loadout.scanError ? 'Usage is not known: the session logs could not be scanned' : 'Scanning session logs…'
    : since ? `Usage from logs since ${since} · ${sessions} ${sessions === 1 ? 'session' : 'sessions'} scanned` : 'No session logs found'

  const unread = Object.values(loadout.rows?.unreadable ?? {}).some((kinds) => kinds.includes(kind))
  const measured = (count: number, own = within) =>
    own.length === 0 ? (unread ? null : count) : measuredCount(count, own.flatMap((r) => r.slots.filter(holds).map((s) => s.cell)), unread)
  // What the menu says of a place: null where the picked figure would not be known there.
  const inPlace = (source: Source) => {
    const own = filterRows(all, { kind: 'from', source }, '', now)
    const count = filterRows(own, filter, '', now).length
    if (filter.kind === 'missingIn') return own.some((r) => !r.readOnly && r.slots.some((s) => s.agent.id === filter.agent && s.state === 'unknown')) ? null : count
    return filter.kind === 'all' ? count : measured(count, own)
  }

  // An agent that lacks nothing has no figure. Which ones have one does not depend on the place that is picked.
  const lacking = totals.agents.filter((c) => c.missing > 0 || c.unknown > 0 || (filter.kind === 'missingIn' && filter.agent === c.agent.id))
  const metrics: Metric[] = [
    { key: 'all', label: `All ${words.many}`, value: within.length, hint: source ? `of ${all.length}` : lacking.length === 0 && totals.agents.length > 1 ? 'nothing missing' : `${totals.from.global} global` },
    ...lacking.map(({ agent }) => {
      const { missing = 0, copyable = 0, unknown = 0 } = counts.agents.find((c) => c.agent.id === agent.id) ?? {}
      return {
        key: `missing:${agent.id}`,
        icon: <span className="shrink-0 text-foreground"><AgentMark id={agent.id} name={agent.name} /></span>,
        label: `Missing in ${agent.name}`,
        short: 'Missing',
        value: unknown > 0 ? null : missing,
        hint: unknown > 0 ? 'some files unreadable' : missing === 0 ? undefined : copyable === missing ? 'can be added' : `${copyable} can be added`,
      }
    }),
    { key: 'neverRan', label: 'Never ran', value: measured(counts.neverRan), icon: <Clock className="size-3.5 shrink-0 text-warn" strokeWidth={1.75} aria-hidden /> },
    { key: 'addedRecently', label: 'Added recently', short: 'New', value: measured(counts.addedRecently), icon: <CalendarPlus className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden /> },
  ]
  const metric = filter.kind === 'missingIn' ? `missing:${filter.agent}` : filter.kind
  const pick = (key: string) => {
    if (key === 'neverRan' || key === 'addedRecently') setFilter({ kind: key })
    else setFilter(key === 'all' ? { kind: 'all' } : { kind: 'missingIn', agent: key.slice('missing:'.length) })
  }
  const remove = async (r: ItemRow, agentIds: string[]) => {
    setRemoving(null)
    // The files change outside SpaceVibe: the core refuses when the removal is no longer the one shown here.
    const { paths, stillHave } = planRemoval(r, copies, agentIds)
    await loadout.write('loadout.removeFrom', { id: r.writeId, clis: agentIds, expect: { name: r.name, paths, stillHave } })
  }
  const removeMany = async ({ ids, expect, going }: BatchRemoval) => {
    setRemovingMany(false)
    if (await loadout.write('loadout.removeMany', { ids, expect }, rowNames(going.map((g) => g.row)))) selection.drop(going.map((g) => g.row))
  }
  const toggle = (r: ItemRow, { agent, toggle }: Slot) => {
    if (toggle.does === 'copy') void loadout.write('loadout.copyTo', { id: r.writeId, targets: [agent.id] })
    if (toggle.does === 'remove') void remove(r, [agent.id])
    if (toggle.does === 'ask') setRemoving({ key: r.key, agents: toggle.agents })
  }

  return (
    <>
      <PageHeader page={words.page} />
      <div className="@container relative flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col overflow-y-auto px-6 pt-6 pb-8">
          <div className="mx-auto flex w-full max-w-260 flex-[1_0_auto] flex-col">
            {!loadout.rows ? (
              loadout.loadError ? (
                <Note title={`${words.column}s could not be read`} text={loadout.loadError} action={{ label: 'Try Again', run: () => void loadout.reload() }} />
              ) : (
                <Note title={`Reading ${words.many}…`} />
              )
            ) : (
              <div className="flex flex-1 flex-col gap-5">
                {all.length === 0 ? (
                  <div className="flex items-start justify-between gap-6">
                    {problems.length > 0 ? <Note title={`No ${words.many} found`} /> : <Note title={`No ${words.many} yet`} text={words.empty} />}
                    <GuideButton guide={guide} />
                  </div>
                ) : (
                  <PageTitle title={`${words.column}s`} text={words.purpose}>
                    <GuideButton guide={guide} />
                  </PageTitle>
                )}
                <Notices loadout={loadout} problems={problems} home={home} />
                {all.length > 0 && (
                  <>
                    <MetricTabs metrics={metrics} selected={metric} onSelect={pick} />
                    <div className="flex items-center gap-2">
                      <InputGroup size="lg" className="w-auto flex-1">
                        <InputGroupAddon>
                          <Search strokeWidth={1.75} />
                        </InputGroupAddon>
                        <InputGroupInput aria-label={`Filter ${words.many}`} placeholder={`Filter ${words.many}`} value={query} onChange={(e) => setQuery(e.target.value)} />
                      </InputGroup>
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Chip size="lg" pressed={source !== null} menu>
                              {source ? <><SourceIcon source={source} />{SOURCES[source].label}</> : 'Where'}
                            </Chip>
                          }
                        />
                        <DropdownMenuContent align="end" className="w-auto min-w-44">
                          <DropdownMenuItem onClick={() => setSource(null)}>Anywhere</DropdownMenuItem>
                          {(['global', 'project', 'plugin'] as const).map((source) => (
                            <DropdownMenuItem key={source} onClick={() => setSource(source)}>
                              <SourceIcon source={source} />
                              {SOURCES[source].label}
                              <span className="ml-auto pl-4 text-muted-foreground tabular-nums">{inPlace(source) ?? '?'}</span>
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                      <SelectChip selection={selection} />
                    </div>
                    {rows.length > 0 ? (
                      <div ref={track}>
                        <ItemList
                          words={words}
                          groups={groups}
                          sizes={sizes}
                          selected={selected}
                          selection={selection}
                          sort={order}
                          now={now}
                          busy={loadout.busy}
                          onSort={setSort}
                          onSelect={setSelected}
                          onToggle={toggle}
                          onRemove={(r) => setRemoving({ key: r.key, agents: [] })}
                        />
                      </div>
                    ) : (
                      <NoMatch
                        noun={words.one}
                        onClear={() => {
                          setFilter({ kind: 'all' })
                          setSource(null)
                          setQuery('')
                        }}
                      />
                    )}
                    <Origin>{origin}</Origin>
                    {selection.on && (
                      <SelectionBar selection={selection} noun={words.one}>
                        {adds.length > 1 && (
                          <AddMenu
                            choices={adds}
                            all={selection.rows.length}
                            busy={loadout.busy}
                            onAdd={async (to) => (await loadout.write('loadout.copyMany', { ids: to.ids, to: to.agent.id }, rowNames(to.rows))) && selection.drop(selection.rows.filter((r) => to.ids.includes(r.writeId!)))}
                          />
                        )}
                        <RemoveButton count={removable.length} all={selection.rows.length} busy={loadout.busy} onClick={() => setRemovingMany(true)} />
                      </SelectionBar>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
        {guide.open && <Guide guide={guide} onOpen={onOpen} />}
        {row && (
          <>
            <div className="absolute inset-0 z-20 bg-scrim @[920px]:hidden" aria-hidden onClick={(e) => e.detail < 2 && setSelected(null)} />
            <DetailPanel
              row={row}
              removeBlocked={removeBlocked}
              noun={words.one}
              since={since}
              now={now}
              busy={loadout.busy}
              short={short}
              onClose={() => setSelected(null)}
              onToggle={(slot) => toggle(row, slot)}
              onRemove={() => setRemoving({ key: row.key, agents: [] })}
            />
          </>
        )}
        {askMany && <RemoveManyDialog rows={selection.rows} copies={copies} words={words} busy={loadout.busy} short={short} onClose={() => setRemovingMany(false)} onRemove={(batch) => void removeMany(batch)} />}
        {dialogRow && (
          <RemoveDialog
            row={dialogRow}
            asked={removing!.agents}
            copies={copies}
            busy={loadout.busy}
            short={short}
            onClose={() => setRemoving(null)}
            onRemove={(ids) => void remove(dialogRow, ids)}
          />
        )}
      </div>
    </>
  )
}
