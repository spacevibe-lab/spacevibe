import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Plus, Search, TriangleAlert } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import type { CoreMethod } from '@shared/methods'
import type { Verdict } from '@shared/wire'
import { rowNames } from '../equipment/batch'
import { shortPath } from '../equipment/item-rows'
import { MetricTabs, type Metric } from '../equipment/MetricTabs'
import { NoMatch, Note, Notices, problemsOf } from '../equipment/page-parts'
import { ofTicked, RemoveButton, SelectChip, SelectionBar, useSelection } from '../equipment/selection'
import { SourceIcon } from '../equipment/SourceIcon'
import { useHands } from '../equipment/use-hands'
import { GuideButton, useGuide } from '../guide/Guide'
import type { Loadout } from '../loadout'
import type { PageKey } from '../pages'
import { alsoAbout } from '../problem-groups'
import { CodexCard } from './CodexCard'
import { FilePanel } from './FilePanel'
import { AddRuleDialog, RemoveRulesDialog } from './RuleDialogs'
import { ModeCard } from './ModeCard'
import { modeWords } from './permission-mode'
import { RuleList } from './RuleList'
import { RulesGuide } from './RulesGuide'
import { RulePanel } from './RulePanel'
import { buildFiles, countRules, fileMoves, filterFiles, findRow, holdSections, shownFiles, type RuleFile, type RuleFilter, type RuleRow, type Section, tightened, type Selection, VERDICTS } from './rule-rows'
import { useRules } from './use-rules'
import { VerdictIcon } from './VerdictIcon'

// The Rules page (RL1): what each settings file of Claude Code allows, asks for and denies, and Codex's settings beside it, laid
// out as the Skills page is (LB5).
export function RulesPage({ start = null, loadout, home, onOpen }: { start?: Selection | null; loadout: Loadout; home: string | null; onOpen: (page: PageKey) => void }) {
  const rules = useRules(loadout)
  const [filter, setFilter] = useState<Exclude<RuleFilter, { kind: 'file' }>>({ kind: 'all' })
  const [fileKey, setFileKey] = useState<string | null>(null) // the menu's file
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Selection | null>(start)
  const [removing, setRemoving] = useState<Selection | null>(null) // the rule the dialog was opened for
  const [adding, setAdding] = useState(false)

  const dialog = useRef(0) // one number for each time Add Rule opens or closes
  const content = useRef<HTMLDivElement>(null)
  const showAdd = (open: boolean) => {
    dialog.current++
    setAdding(open)
  }

  const roots = loadout.rows?.roots
  const isOff = (id: string) => loadout.off.some((a) => a.id === id)
  const claudeOff = isOff('claude')
  const claude = roots?.claude ?? `${home ?? '~'}/.claude`
  const files = useMemo(() => (claudeOff ? [] : buildFiles(rules.snapshots ?? [], `${claude}/settings.json`)), [rules.snapshots, claude, claudeOff])
  // As on Skills (LB10): the strip counts in the file that is picked, and the menu in the figure that is picked.
  const within = useMemo(() => (fileKey ? files.filter((f) => f.key === fileKey) : files), [files, fileKey])
  const totals = useMemo(() => countRules(files), [files])
  const counts = useMemo(() => countRules(within), [within])
  // A write or a scan moves no rule while a hand is on the list, because the next click would change another rule than the
  // one aimed at. Only what the person picked moves them.
  const { track, left, holding } = useHands()
  const view = JSON.stringify([filter, fileKey, query])
  const shown = useRef<{ view: string; sections: Section[] } | null>(null)
  const sections = useMemo(() => {
    // A picked file that could not be read says so, whatever else is picked: "no match" would say it was read.
    const unread = fileKey ? within.filter((f) => !f.known) : []
    const fresh = unread.length > 0 ? unread.map((file) => ({ file, rows: [] })) : filterFiles(within, filter, query)
    const held = shown.current?.view === view && holding() ? holdSections(shown.current.sections, files) : []
    // A rule just added is selected, so it does not wait.
    const picked = selected?.rule != null ? findRow(files, selected)?.key : undefined
    const has = (list: Section[]) => list.some((s) => s.rows.some((r) => r.key === picked))
    return held.length > 0 && (has(held) || !has(fresh)) ? held : fresh
    // `left` stands for what `holding` reads
  }, [left, holding, view, files, within, fileKey, filter, query, selected])
  useEffect(() => {
    shown.current = { view, sections }
  }, [view, sections])
  const short = (path: string) => shortPath(path, home)
  const shortText = (text: string) => (home ? text.replaceAll(`${home}/`, '~/') : text)

  // The panel stays on a rule that a write took out of the filter; a filter picked later that hides the rule closes it.
  const found = selected?.rule != null ? findRow(files, selected) : null
  const listed = sections.some((s) => s.rows.some((r) => r.key === found?.key))
  const seenIn = useRef<string | null>(null)
  useEffect(() => {
    if (listed) seenIn.current = view
    else if (seenIn.current !== view) seenIn.current = null // back in the first filter, it must not open by itself
  }, [listed, view])
  const row = listed || seenIn.current === view ? found : null
  const file = selected && selected.rule === null ? (sections.find((s) => s.file.key === selected.file && s.file.known)?.file ?? null) : null
  const guide = useGuide(row !== null || file !== null, () => setSelected(null))
  const going = removing && findRow(files, removing)
  // The rule can go under an open dialog, or change its verdict; the dialog must not come back for another one.
  const dialogRow = going?.verdict === removing?.verdict ? going : null
  useEffect(() => {
    if (removing && !dialogRow) setRemoving(null)
  }, [removing, dialogRow])

  const clear = () => {
    setFilter({ kind: 'all' })
    setFileKey(null)
    setQuery('')
  }
  const [removingMany, setRemovingMany] = useState(false)
  const listRows = useMemo(() => sections.flatMap((s) => s.rows), [sections])
  const everyRow = useMemo(() => files.flatMap((f) => f.rows), [files])
  const selection = useSelection(listRows, everyRow, () => true, () => setSelected(null))
  const askMany = removingMany && selection.rows.length > 0
  useEffect(() => {
    if (removingMany && !askMany) setRemovingMany(false)
  }, [removingMany, askMany])
  // One entry, so one Undo, however many files the rules stand in.
  const changeMany = async (rows: RuleRow[], to: Verdict | null) => {
    setRemovingMany(false)
    const own = [...new Set(rows.map((r) => r.file))]
    const about = own.length > 1 ? rowNames(own) : own[0].name.includes('/') ? short(own[0].path) : undefined
    if (await loadout.write('rules.changeMany', { to, files: fileMoves(rows) }, about)) selection.drop(rows)
  }

  // Closing the panel gives the focus back to the list it was opened from.
  const close = () => {
    const from = selected?.file
    const inPanel = document.activeElement?.closest('aside')
    setSelected(null)
    if (inPanel && from) content.current?.querySelector<HTMLElement>(`[role="listbox"][data-file="${CSS.escape(from)}"]`)?.focus({ preventScroll: true })
  }

  const write = (method: CoreMethod, target: RuleFile, params: Record<string, unknown>) => 
    // The core's sentence names the project's folder only; where two share that name, the toast shows the path too.
    loadout.write(method, { scope: target.scope, dir: target.dir, ...params }, target.name.includes('/') ? short(target.path) : undefined)
  const change = (r: RuleRow, to: Verdict) => {
    // The selection follows the rule to its new verdict, also when the filter then hides it.
    void write('rules.changeVerdict', r.file, { rule: r.rule, from: r.verdict, to }).then((done) => {
      if (done) setSelected((s) => (s?.file === r.file.key && s.rule === r.rule && s.verdict === r.verdict ? { ...s, verdict: to } : s))
    })
  }
  const remove = (r: RuleRow) => {
    setRemoving(null)
    // Else the panel would stay open on the same text under another verdict.
    void write('rules.remove', r.file, { verdict: r.verdict, rule: r.rule }).then((done) => {
      if (done) setSelected((s) => (s?.file === r.file.key && s.rule === r.rule && s.verdict === r.verdict ? null : s))
    })
  }
  const add = (target: RuleFile, verdict: Verdict, rule: string) => {
    const mine = dialog.current
    void write('rules.add', target, { verdict, rule }).then((done) => {
      // A refusal is in the toast, and what was typed stays. A dialog closed meanwhile has nothing left to follow.
      if (!done || dialog.current !== mine) return
      showAdd(false)
      clear()
      if (!selection.on) setSelected({ file: target.key, rule, verdict })
    })
  }

  // A file SpaceVibe could not read may hold what is behind a 0.
  const known = (kind: 'all' | 'open' | 'noEffect' | Verdict) => (counts.unknown && counts[kind] === 0 ? null : counts[kind])
  const metrics: Metric[] = [
    { key: 'all', label: 'All rules', value: known('all'), hint: fileKey ? `of ${totals.all}` : `in ${counts.files} ${counts.files === 1 ? 'file' : 'files'}` },
    { key: 'open', label: 'Whole tool', value: known('open'), hint: 'no prompt', icon: <VerdictIcon verdict="open" /> },
    ...VERDICTS.map(({ value, label }) => ({ key: value, label, value: known(value), icon: <VerdictIcon verdict={value} /> })),
    // Rare, so the figure stands there only when it says something.
    ...(totals.noEffect > 0 || filter.kind === 'noEffect' ? [{ key: 'noEffect', label: 'No effect', short: 'No-op', value: known('noEffect'), icon: <TriangleAlert className="size-3.5 shrink-0 text-warn" strokeWidth={1.75} aria-hidden /> }] : []),
  ]
  const askRemove = (r: RuleRow) => setRemoving({ file: r.file.key, rule: r.rule, verdict: r.verdict })
  const inMenu = shownFiles(files)
  const picked = inMenu.find((f) => f.key === fileKey)
  const globalFile = files.find((f) => f.scope === 'global')
  const mode = globalFile && modeWords(globalFile)
  const problems = [...new Set(files.flatMap((f) => f.problems))]
  const codex = isOff('codex') ? undefined : rules.snapshots?.[0]?.codex
  const codexCard = codex && <CodexCard codex={codex} path={`${roots?.codex ?? `${home ?? '~'}/.codex`}/config.toml`} short={shortText} />
  // A rule cannot go into a file SpaceVibe could not read: the core would refuse it.
  const targets = files.filter((f) => f.known)

  return (
    <>
      <PageHeader page="rules" />
      <div ref={content} className="@container relative flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col overflow-y-auto px-6 pt-6 pb-8">
          <div className="mx-auto flex w-full max-w-260 flex-[1_0_auto] flex-col">
            {!rules.snapshots ? (
              rules.error ? (
                <Note title="Rules could not be read" text={rules.error} action={{ label: 'Try Again', run: () => void rules.reload() }} />
              ) : (
                <Note title="Reading rules…" />
              )
            ) : claudeOff ? (
              <div className="flex flex-col gap-5">
                <Note title="Rules" text="This page lists the permission rules of Claude Code, which is turned off. Turn it on in Agents to see them." />
                {codexCard}
              </div>
            ) : (
              <div className="flex flex-1 flex-col gap-5">
                <div className="flex items-start justify-between gap-6">
                  {totals.all === 0 ? (
                    <Note
                      title={totals.unknown ? 'No rules found' : 'No rules yet'}
                      text="A rule makes Claude Code allow, ask about or deny something, such as a command, a folder or a website. Write one with Add Rule, or set a file's Capabilities in the list. SpaceVibe looked in the global settings file and in each project's shared and local one."
                    />
                  ) : (
                    <div className="flex flex-col gap-1">
                      <h1 className="text-xl font-medium">Rules</h1>
                      <p className="text-muted-foreground">What Claude Code may do alone, must ask you about, or may never do</p>
                    </div>
                  )}
                  <div className="flex shrink-0 items-center gap-2">
                    <GuideButton guide={guide} />
                    <Button disabled={targets.length === 0} onClick={() => showAdd(true)}>
                      <Plus className="size-3.5" strokeWidth={1.75} />
                      Add Rule
                    </Button>
                  </div>
                </div>
                <Notices loadout={{ ...loadout, loadError: rules.error ?? loadout.loadError, scanError: null, reload: async () => void (await Promise.all([loadout.reload(), rules.reload()])) }} problems={[...problems, ...alsoAbout(problems, problemsOf(loadout), home)]} home={home} />
                {problems.length > 0 && <p className="-mt-3 text-xs text-muted-foreground">SpaceVibe changes nothing in {problems.length === 1 ? 'that file' : 'those files'}.</p>}
                {mode && <ModeCard words={mode} />}
                {totals.all > 0 && (
                  <>
                    <MetricTabs metrics={metrics} selected={filter.kind} onSelect={(key) => setFilter({ kind: key as typeof filter.kind })} />
                    <div className="flex items-center gap-2">
                      <InputGroup size="lg" className="w-auto min-w-0 flex-1">
                        <InputGroupAddon>
                          <Search strokeWidth={1.75} />
                        </InputGroupAddon>
                        <InputGroupInput aria-label="Filter rules" placeholder="Filter rules" value={query} onChange={(e) => setQuery(e.target.value)} />
                      </InputGroup>
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Chip size="lg" pressed={fileKey !== null} menu>
                              {picked && <SourceIcon source={picked.scope === 'global' ? 'global' : 'project'} />}
                              <span className="max-w-50 truncate">{picked?.name ?? 'File'}</span>
                            </Chip>
                          }
                        />
                        <DropdownMenuContent align="end" className="w-auto max-w-80 min-w-44">
                          <DropdownMenuItem onClick={() => setFileKey(null)}>Any file</DropdownMenuItem>
                          {inMenu.map((f) => (
                            <DropdownMenuItem key={f.key} title={short(f.path)} onClick={() => setFileKey(f.key)}>
                              <SourceIcon source={f.scope === 'global' ? 'global' : 'project'} />
                              <span className="truncate">{f.name}</span>
                              <span className="ml-auto pl-4 text-muted-foreground tabular-nums">{f.known ? countRules([f])[filter.kind] : '?'}</span>
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                      <SelectChip selection={selection} />
                    </div>
                  </>
                )}
                {sections.length > 0 ? (
                  <div ref={track}>
                    <RuleList
                      sections={sections}
                      selectedRow={row?.key ?? null}
                      selectedFile={file?.key ?? null}
                      selection={selection}
                      busy={rules.busy}
                      short={short}
                      onSelectRow={(r) => setSelected(r && { file: r.file.key, rule: r.rule, verdict: r.verdict })}
                      onSelectFile={(f) => setSelected((s) => (s?.file === f.key && s.rule === null ? null : { file: f.key, rule: null }))}
                      onAsk={(r) => change(r, 'ask')}
                      onRemove={askRemove}
                      onEnterPanel={() => content.current?.querySelector<HTMLElement>('aside [aria-pressed="true"]')?.focus()}
                    />
                  </div>
                ) : (
                  <NoMatch
                    noun="rule"
                    onClear={clear}
                  />
                )}
                {codexCard}
                {selection.on && totals.all > 0 && (
                  <SelectionBar selection={selection} noun="rule">
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="outline" focusableWhenDisabled disabled={rules.busy || tightened(selection.rows, 'deny').length === 0}>Change to…<ChevronDown className="size-3.5" strokeWidth={1.75} /></Button>} />
                      <DropdownMenuContent align="end" side="top" className="w-auto min-w-44">
                        {VERDICTS.filter((v) => v.value !== 'allow').map(({ value, label }) => {
                          const rows = tightened(selection.rows, value)
                          return (
                            <DropdownMenuItem key={value} disabled={rows.length === 0} onClick={() => void changeMany(rows, value)}>
                              <VerdictIcon verdict={value} />
                              {label}
                              <span className="ml-auto pl-4 text-muted-foreground tabular-nums">{ofTicked(rows.length, selection.rows.length)}</span>
                            </DropdownMenuItem>
                          )
                        })}
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <RemoveButton count={selection.rows.length} all={selection.rows.length} busy={rules.busy} onClick={() => setRemovingMany(true)} />
                  </SelectionBar>
                )}
              </div>
            )}
          </div>
        </div>
        {(row || file) && <div className="absolute inset-0 z-20 bg-scrim @[920px]:hidden" aria-hidden onClick={(e) => e.detail < 2 && setSelected(null)} />}
        {guide.open && <RulesGuide guide={guide} onOpen={onOpen} />}
        {row && <RulePanel row={row} busy={rules.busy} short={short} onClose={close} onVerdict={(to) => change(row, to)} onRemove={() => askRemove(row)} />}
        {file && <FilePanel key={file.key} file={file} busy={rules.busy} short={short} onClose={close} onSet={(cell, verdict) => write('rules.setCapability', file, { capability: cell.capability, verdict })} />}
        {askMany && <RemoveRulesDialog rows={selection.rows} busy={rules.busy} short={short} onClose={() => setRemovingMany(false)} onRemove={() => void changeMany(selection.rows, null)} />}
        {dialogRow && <RemoveRulesDialog rows={[dialogRow]} busy={rules.busy} short={short} onClose={() => setRemoving(null)} onRemove={() => remove(dialogRow)} />}
        {adding && <AddRuleDialog files={targets} first={file?.key ?? row?.file.key ?? 'global:'} busy={rules.busy} short={short} onClose={() => showAdd(false)} onAdd={add} />}
      </div>
    </>
  )
}
