import { useCallback, useEffect, useMemo, useState } from 'react'
import type { AppIdentity, CoreFailure } from '@shared/methods'
import { SidebarProvider } from '@/components/ui/sidebar'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { PageHeader } from '@/components/page-header'
import { ActivityPage } from './activity/ActivityPage'
import { AgentsPage } from './agents/AgentsPage'
import { firstRun } from './agents/first-run'
import { FirstRunPage } from './agents/FirstRunPage'
import { ItemPage } from './equipment/ItemPage'
import { Note } from './equipment/page-parts'
import { HowPage } from './guide/HowPage'
import { HooksPage } from './hooks/HooksPage'
import type { Target } from './inbox/inbox-rows'
import { InboxPage } from './inbox/InboxPage'
import { useInbox } from './inbox/use-inbox'
import { LimitsPage } from './limits/LimitsPage'
import { useLoadout } from './loadout'
import { McpPage } from './mcp/McpPage'
import { ALL_PAGES, type PageKey } from './pages'
import { RulesPage } from './rules/RulesPage'
import { SettingsPage } from './settings/SettingsPage'
import { UndoDialog } from './settings/UndoDialog'
import { CoreWaiting } from './CoreWaiting'
import { AppSidebar } from './Sidebar'
import { StoragePage } from './storage/StoragePage'
import { UsagePage } from './usage/UsagePage'
import { useTokenScan } from './usage/use-usage'
import { focusList, useFocus } from './use-focus'
import { useMenu } from './use-menu'

type CoreState = { kind: 'starting' } | { kind: 'ready'; identity: AppIdentity } | { kind: 'failed'; message: string }

export function App() {
  const [page, setOpenPage] = useState<PageKey>('inbox')
  const [target, setTarget] = useState<Target | null>(null) // what a finding of the Inbox picks on the page it opens
  const [core, setCore] = useState<CoreState>({ kind: 'starting' })
  const [now, setNow] = useState(() => new Date())
  // The equipment lists say nothing finer than a day, by UTC as the logs do, so the clock redraws them once a day only.
  const day = now.toISOString().slice(0, 10)
  const today = useMemo(() => new Date(day), [day])
  const loadout = useLoadout()
  const tokenScan = useTokenScan(loadout.scannedAt)
  const { asking, close: closeAsking } = useMenu(loadout)
  const inbox = useInbox(loadout, page === 'inbox', now)
  const setPage = useCallback((next: PageKey) => {
    setTarget(null)
    setOpenPage(next)
  }, [])
  const openedBy = useFocus(page)
  const openTarget = (next: Target) => {
    setTarget(next)
    setOpenPage(next.page)
  }

  // Relative days and "scanned N min ago" move on while the window stays open.
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(timer)
  }, [])

  // Asked again once the core answers a read, so a failed first start does not stay on the page.
  const reached = loadout.rows !== null
  useEffect(() => {
    window.winch.identity().then(
      (identity) => setCore({ kind: 'ready', identity }),
      (failure: CoreFailure) => setCore({ kind: 'failed', message: failure.message }),
    )
  }, [reached])

  // ⌘1…⌘9 open the pages in sidebar order, and take the keyboard to the list of the one that is open already.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!event.metaKey || event.altKey || event.ctrlKey) return
      const n = Number(event.key)
      if (n >= 1 && n <= 9 && ALL_PAGES[n - 1]) {
        event.preventDefault()
        if (ALL_PAGES[n - 1].key === page) focusList(true)
        else openedBy('shortcut')
        setPage(ALL_PAGES[n - 1].key)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [page, setPage, openedBy])

  const allOff = loadout.registry.length === 0 && loadout.off.length > 0
  // Agents, Settings and How Agents Work have something to say without an agent.
  const needsAgent = page !== 'agents' && page !== 'settings' && page !== 'how'
  const first = useMemo(() => firstRun(loadout), [loadout.rows, loadout.registry, loadout.off, loadout.found])
  const current = ALL_PAGES.find((p) => p.key === page) ?? ALL_PAGES[0]
  return (
    <TooltipProvider>
      <SidebarProvider className="h-full min-h-0">
        <AppSidebar active={page} onSelect={setPage} onKeys={() => openedBy('sidebar')} scan={loadout} findings={inbox.open.length} now={now} />
        <main className="flex min-w-0 flex-1 flex-col outline-none" data-page={page} data-core={core.kind}>
          <CoreWaiting />
          {first && needsAgent ? (
            <FirstRunPage page={page} first={first} loadout={loadout} home={core.kind === 'ready' ? core.identity.home : null} onOpen={setPage} />
          ) : allOff && needsAgent ? (
            <>
              <PageHeader page={page} />
              <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-6 pb-8">
                <div className="mx-auto w-full max-w-260">
                  <Note title="Every agent is turned off" text="SpaceVibe shows nothing here until one is turned on." action={{ label: 'Open Agents', run: () => setPage('agents') }} />
                </div>
              </div>
            </>
          ) : page === 'inbox' ? (
            <InboxPage inbox={inbox} loadout={loadout} now={now} home={core.kind === 'ready' ? core.identity.home : null} onOpen={openTarget} onPage={setPage} />
          ) : page === 'skills' || page === 'subagents' ? (
            <ItemPage key={page} start={target?.page === page ? target.filter : undefined} kind={page === 'skills' ? 'skill' : 'agent'} loadout={loadout} now={today} home={core.kind === 'ready' ? core.identity.home : null} onOpen={setPage} />
          ) : page === 'hooks' ? (
            <HooksPage start={target?.page === 'hooks' ? target.selected : undefined} loadout={loadout} now={today} home={core.kind === 'ready' ? core.identity.home : null} onOpen={setPage} />
          ) : page === 'mcp' ? (
            <McpPage loadout={loadout} now={today} home={core.kind === 'ready' ? core.identity.home : null} onOpen={setPage} />
          ) : page === 'limits' ? (
            <LimitsPage start={target?.page === 'limits' ? target.filter : undefined} off={loadout.off} onOpen={setPage} />
          ) : page === 'usage' ? (
            <UsagePage scan={tokenScan} registry={loadout.registry} off={loadout.off} now={now} home={core.kind === 'ready' ? core.identity.home : null} onOpen={setPage} />
          ) : page === 'rules' ? (
            <RulesPage start={target?.page === 'rules' ? target.selected : undefined} loadout={loadout} home={core.kind === 'ready' ? core.identity.home : null} onOpen={setPage} />
          ) : page === 'activity' ? (
            <ActivityPage start={target?.page === 'activity' ? target.selected : undefined} agents={loadout.registry} off={loadout.off} hooks={loadout.rows?.hooks} now={now} home={core.kind === 'ready' ? core.identity.home : null} onOpen={setPage} />
          ) : page === 'storage' ? (
            <StoragePage loadout={loadout} home={core.kind === 'ready' ? core.identity.home : null} onOpen={setPage} />
          ) : page === 'agents' ? (
            <AgentsPage loadout={loadout} home={core.kind === 'ready' ? core.identity.home : null} onOpen={setPage} />
          ) : page === 'how' ? (
            <HowPage loadout={loadout} findings={inbox.open.length} home={core.kind === 'ready' ? core.identity.home : null} onOpen={setPage} />
          ) : page === 'settings' ? (
            <SettingsPage loadout={loadout} identity={core.kind === 'ready' ? core.identity : null} now={now} onOpen={setPage} />
          ) : (
            <>
              <PageHeader page={page} />
              <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-6 pb-8">
                <h1 className="text-xl font-medium">{current.label} is not built yet</h1>
                <p className="mt-1 text-muted-foreground">
                  {core.kind === 'starting' && 'Starting the core…'}
                  {core.kind === 'ready' && `Core ${core.identity.core.version} is running.`}
                  {core.kind === 'failed' && core.message}
                </p>
              </div>
            </>
          )}
        </main>
      </SidebarProvider>
      {asking && <UndoDialog row={asking} onClose={closeAsking} onUndo={() => void loadout.undo(asking.entry)} />}
      {/* Above the detail panel's footer, so a toast never covers Remove. */}
      <Toaster position="bottom-right" offset={{ bottom: 68 }} />
    </TooltipProvider>
  )
}
