import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Clock, FileX, Power, Search, ShieldAlert } from 'lucide-react'
import { cn } from 'cn'
import { PageHeader } from '@/components/page-header'
import { Chip } from '@/components/ui/chip'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { MetricTabs, type Metric } from '../equipment/MetricTabs'
import { rowNames } from '../equipment/batch'
import type { Sort } from '../equipment/item-rows'
import { dayText, NoMatch, Note, Notices, Origin, PageTitle } from '../equipment/page-parts'
import { GuideButton, useGuide } from '../guide/Guide'
import { AddMenu, RemoveButton, SelectChip, SelectionBar, useSelection } from '../equipment/selection'
import type { Loadout } from '../loadout'
import type { PageKey } from '../pages'
import { McpGuide } from './McpGuide'
import { McpList } from './McpList'
import { McpPanel } from './McpPanel'
import { RemoveManyMcpDialog, RemoveMcpDialog } from './RemoveMcpDialog'
import { mcpAddChoices, stillHave, type McpBatch } from './mcp-batch'
import { buildMcpRows, canRemoveServer, countServers, countText, figure, filterServers, groupServers, mayBeMore, runsWhere, serverOrigin, sortServers, type FigureKind, type McpFilter, type McpRow, type McpSlot } from './mcp-rows'
import { useHeldRows } from './use-held-rows'
import { useMcp } from './use-mcp'

// The MCP servers page (MS1 to MS4): which server an agent has, which runs a tool without asking and which was never used,
// laid out as the other lists are (LB1 to LB6).
export function McpPage({ loadout, now, home, onOpen }: { loadout: Loadout; now: Date; home: string | null; onOpen: (page: PageKey) => void }) {
  const mcp = useMcp(loadout)
  const [filter, setFilter] = useState<{ kind: 'all' | FigureKind }>({ kind: 'all' })
  const [show, setShow] = useState<McpFilter | null>(null) // the menu's
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort>({ by: 'name', dir: 'asc' })
  const [selected, setSelected] = useState<string | null>(null)
  const [removing, setRemoving] = useState<{ key: string; agents: string[] } | null>(null) // the row the dialog was opened for

  const scanFailed = loadout.scanError !== null && !loadout.scanning
  const short = useCallback((text: string) => (home ? text.replaceAll(`${home}/`, '~/') : text), [home])
  const all = useMemo(() => (mcp.data ? buildMcpRows(mcp.data, loadout.registry, scanFailed) : []), [mcp.data, loadout.registry, scanFailed])
  // As on Skills (LB10): the strip counts in what the menu picked, and the menu in the figure that is picked.
  const within = useMemo(() => (show ? filterServers(all, show, '', now) : all), [all, show, now])
  const matching = useMemo(() => sortServers(filterServers(within, filter, query, now), sort, now), [within, filter, query, sort, now])
  const projects = mcp.data?.projects ?? []
  const filtered = JSON.stringify([filter, show, query])
  const { rows, track } = useHeldRows(matching, all, JSON.stringify([filter, show, query, sort]))
  // The panel stays on a row that a write took out of the filter; a filter picked later that hides the row closes it.
  const seenIn = useRef<string | null>(null)
  const listed = rows.some((r) => r.key === selected)
  useEffect(() => {
    if (listed) seenIn.current = filtered
    else if (seenIn.current !== filtered) seenIn.current = null // back in the first filter, it must not open by itself
  }, [listed, filtered])
  const row = (listed || seenIn.current === filtered ? all.find((r) => r.key === selected) : null) ?? null
  const guide = useGuide(row !== null, () => setSelected(null))
  // The server can go away under an open dialog; the dialog must not come back later, or for another server.
  const dialogRow = all.find((r) => r.key === removing?.key) ?? null
  useEffect(() => {
    if (removing && !dialogRow) setRemoving(null)
  }, [removing, dialogRow])

  const [removingMany, setRemovingMany] = useState(false)
  const inOrder = useMemo(() => groupServers(rows).flatMap((g) => g.rows), [rows]) // as the list shows them
  const selection = useSelection(inOrder, all, (r) => canRemoveServer(r) || r.slots.some((s) => s.toggle.does === 'copy'), () => setSelected(null))
  const removable = selection.rows.filter(canRemoveServer)
  const askMany = removingMany && removable.length > 0
  useEffect(() => {
    if (removingMany && !askMany) setRemovingMany(false)
  }, [removingMany, askMany])

  const { busy } = mcp
  const problems = [...new Set([...(mcp.data?.problems ?? []), ...(loadout.usage?.problems ?? [])])]
  const reload = async () => {
    await Promise.all([loadout.reload(), mcp.reload()])
  }
  const oldest = Object.values(loadout.usage?.windows ?? {}).map((w) => w.oldest).filter((d) => d !== null).sort()[0]
  const isOff = (id: string) => loadout.off.some((a) => a.id === id)
  const looked = isOff('claude') ? "Codex's settings" : `Claude Code's ${isOff('codex') ? '' : "and Codex's "}settings, in your projects' .mcp.json files and in your Claude Code plugins`
  const usage =
    mcp.data?.usage === 'ready' && loadout.usage
      ? oldest ? `usage since ${dayText(oldest)}` : 'no session logs found'
      : scanFailed ? 'usage not known: the session logs could not be scanned' : 'Scanning session logs…'
  const whole = mcp.data?.claudeRead && mcp.data.codexRead
  // A figure within a choice of the menu. With Codex's file unread no server is known to be missing in it, so no figure of
  // those is certain.
  const figureIn = (kind: FigureKind, picked: McpFilter | null, own: McpRow[]) => {
    if (!mcp.data) return { value: null }
    if (own.length === 0 && whole) return { value: 0 }
    const unsure = picked?.kind === 'missingIn' && picked.agent === 'codex' && !mcp.data.codexRead
    return figure(kind, countServers(own, now)[kind], own, unsure ? { ...mcp.data, rulesRead: false } : mcp.data)
  }
  // The menu says of a choice what the picked figure will say once it is made.
  const inMenu = (f: McpFilter) => {
    if (!mcp.data) return 0
    const own = filterServers(all, f, '', now)
    if (filter.kind === 'all') return countText(own.length, mayBeMore(f, mcp.data))
    const { value, text } = figureIn(filter.kind, f, own)
    return text ?? value ?? '?'
  }
  const agents = all[0]?.slots.map((s) => s.agent) ?? []
  const adds = mcpAddChoices(selection.rows, agents)

  const icon = { runs: ShieldAlert, scriptMissing: FileX, off: Power, neverRan: Clock }
  const metric = (key: keyof typeof icon, label: string, hint?: string, shortLabel?: string): Metric => {
    const Icon = icon[key]
    return { key, label, short: shortLabel, icon: <Icon className={cn('size-3.5 shrink-0', key !== 'off' && 'text-warn')} strokeWidth={1.75} aria-hidden />, hint, ...figureIn(key, show, within) } as Metric
  }
  const metrics: Metric[] = [
    { key: 'all', label: 'All servers', value: within.length, ...(whole ? { hint: show ? `of ${all.length}` : `${all.filter((r) => r.server.source === 'user').length} global` } : { text: `${within.length}+`, hint: 'some files unreadable' }) },
    metric('runs', 'Runs without asking', runsWhere(within, projects, short), 'No prompt'),
    metric('scriptMissing', 'Script missing', undefined, 'Missing'),
    metric('off', 'Turned off', undefined, 'Off'),
    metric('neverRan', 'Never ran'),
  ]
  // The filters that are no figure of the strip.
  const shows: { filter: McpFilter; label: string; count: number | string }[] = [
    { filter: { kind: 'remote' }, label: 'Remote', count: inMenu({ kind: 'remote' }) },
    { filter: { kind: 'local' }, label: 'Local', count: inMenu({ kind: 'local' }) },
    ...(agents.length > 1 ? agents : []).map((a) => {
      const filter: McpFilter = { kind: 'missingIn', agent: a.id }
      return { filter, label: `Missing in ${a.name}`, count: inMenu(filter) }
    }),
  ]
  const shown = shows.find((s) => JSON.stringify(s.filter) === JSON.stringify(show))

  const remove = (r: McpRow, agentIds: string[]) => {
    setRemoving(null)
    void loadout.write('mcp.remove', { id: r.key, agents: agentIds, expect: { stillHave: stillHave(r, agentIds) } })
  }
  const removeMany = async ({ servers, going }: McpBatch) => {
    setRemovingMany(false)
    const gone = going.map((g) => g.row)
    if (await loadout.write('mcp.removeMany', { servers }, rowNames(gone))) selection.drop(gone)
  }
  const toggle = (r: McpRow, { agent, toggle }: McpSlot) => {
    if (toggle.does === 'copy') void loadout.write('mcp.copy', { id: r.key, to: agent.id })
    if (toggle.does === 'remove') remove(r, [agent.id])
    if (toggle.does === 'ask') setRemoving({ key: r.key, agents: toggle.agents })
  }
  const setEnabled = (r: McpRow, { agent }: McpSlot, enabled: boolean, project?: string) =>
    void loadout.write('mcp.setEnabled', { id: r.key, agent: agent.id, ...(project ? { project } : {}), enabled })

  return (
    <>
      <PageHeader page="mcp" />
      <div className="@container relative flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col overflow-y-auto px-6 pt-6 pb-8">
          <div className="mx-auto flex w-full max-w-260 flex-[1_0_auto] flex-col">
            {!mcp.data ? (
              mcp.error ? (
                <Note title="MCP servers could not be read" text={mcp.error} action={{ label: 'Try Again', run: () => void reload() }} />
              ) : (
                <Note title="Reading MCP servers…" />
              )
            ) : (
              <div className="flex flex-1 flex-col gap-5">
                {all.length === 0 ? (
                  <div className="flex items-start justify-between gap-6">
                    {problems.length > 0 ? (
                      <Note title="No MCP servers found" />
                    ) : (
                      <Note
                        title="No MCP servers yet"
                        text={`MCP servers give an agent more tools, from a program on this Mac or a service on the web. SpaceVibe looked in ${looked}.`}
                      />
                    )}
                    <GuideButton guide={guide} />
                  </div>
                ) : (
                  <PageTitle title="MCP servers" text="Programs and web services that give an agent more tools">
                    <GuideButton guide={guide} />
                  </PageTitle>
                )}
                <Notices loadout={{ ...loadout, loadError: mcp.error ?? loadout.loadError, reload }} problems={problems} home={home} />
                {all.length > 0 && (
                  <>
                    <MetricTabs metrics={metrics} selected={filter.kind} onSelect={(key) => setFilter({ kind: key as typeof filter.kind })} />
                    <div className="flex items-center gap-2">
                      <InputGroup size="lg" className="w-auto flex-1">
                        <InputGroupAddon>
                          <Search strokeWidth={1.75} />
                        </InputGroupAddon>
                        <InputGroupInput aria-label="Filter servers" placeholder="Filter servers" value={query} onChange={(e) => setQuery(e.target.value)} />
                      </InputGroup>
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Chip size="lg" pressed={!!shown} menu>
                              {shown?.label ?? 'Show'}
                            </Chip>
                          }
                        />
                        <DropdownMenuContent align="end" className="w-auto min-w-44">
                          <DropdownMenuItem onClick={() => setShow(null)}>Any server</DropdownMenuItem>
                          {shows.map(({ filter, label, count }) => (
                            <DropdownMenuItem key={label} onClick={() => setShow(filter)}>
                              {label}
                              <span className="ml-auto pl-4 text-muted-foreground tabular-nums">{count}</span>
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                      <SelectChip selection={selection} />
                    </div>
                    {rows.length > 0 ? (
                      <div ref={track}>
                        <McpList
                          rows={rows}
                          projects={projects}
                          selected={selected}
                          selection={selection}
                          sort={sort}
                          now={now}
                          busy={busy}
                          short={short}
                          onSort={setSort}
                          onSelect={setSelected}
                          onToggle={toggle}
                          onRemove={(r) => setRemoving({ key: r.key, agents: [] })}
                        />
                      </div>
                    ) : (
                      <NoMatch
                        noun="server"
                        onClear={() => {
                          setFilter({ kind: 'all' })
                          setShow(null)
                          setQuery('')
                        }}
                      />
                    )}
                    <Origin>{serverOrigin(all, mcp.data.agents, usage)}</Origin>
                    {selection.on && (
                      <SelectionBar selection={selection} noun="server">
                        {adds.length > 1 && (
                          <AddMenu
                            choices={adds}
                            all={selection.rows.length}
                            busy={busy}
                            onAdd={async (to) => (await loadout.write('mcp.copyMany', { ids: to.ids, to: to.agent.id }, rowNames(to.rows))) && selection.drop(selection.rows.filter((r) => to.ids.includes(r.key)))}
                          />
                        )}
                        <RemoveButton count={removable.length} all={selection.rows.length} busy={busy} onClick={() => setRemovingMany(true)} />
                      </SelectionBar>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
        {guide.open && <McpGuide guide={guide} onOpen={onOpen} />}
        {row && (
          <>
            <div className="absolute inset-0 z-20 bg-scrim @[920px]:hidden" aria-hidden onClick={(e) => e.detail < 2 && setSelected(null)} />
            <McpPanel
              row={row}
              projects={projects}
              now={now}
              busy={busy}
              short={short}
              onClose={() => setSelected(null)}
              onToggle={(slot) => toggle(row, slot)}
              onEnabled={(slot, enabled, project) => setEnabled(row, slot, enabled, project)}
              onRemove={() => setRemoving({ key: row.key, agents: [] })}
              onOpenRules={() => onOpen('rules')}
            />
          </>
        )}
        {askMany && <RemoveManyMcpDialog rows={selection.rows} projects={projects} busy={busy} short={short} onClose={() => setRemovingMany(false)} onRemove={(batch) => void removeMany(batch)} />}
        {dialogRow && (
          <RemoveMcpDialog
            row={dialogRow}
            asked={removing!.agents}
            projects={projects}
            busy={busy}
            short={short}
            onClose={() => setRemoving(null)}
            onRemove={(ids) => remove(dialogRow, ids)}
          />
        )}
      </div>
    </>
  )
}
