import { useState, type ReactNode } from 'react'
import { Archive, ArrowRight, Check, ClipboardCopy, Clock, Plus, Scale, Trash2, Undo2 } from 'lucide-react'
import { cn } from 'cn'
import { toast } from 'sonner'
import type { LoginItem } from '@shared/login-item'
import type { AppIdentity } from '@shared/methods'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Short } from '../equipment/cells'
import { shortPath } from '../equipment/item-rows'
import { Origin, PageTitle } from '../equipment/page-parts'
import { longSpan } from '../activity/activity-rows'
import { GuideButton, GuidedPage, useGuide } from '../guide/Guide'
import type { Loadout } from '../loadout'
import type { PageKey } from '../pages'
import { copyText } from './copy-text'
import { SettingsGuide } from './SettingsGuide'
import { changeRows, readingAge, removeCommand, type ChangeKind, type ChangeRow } from './settings-rows'
import { UndoDialog } from './UndoDialog'
import { useLoginItem, type LoginItemState } from './use-login-item'
import { useSettings } from './use-settings'

const FIRST = 10
const ICONS: Record<ChangeKind, typeof Plus> = { added: Plus, removed: Trash2, changed: Scale, moved: Archive, other: Check }

function Section({ title, side, children }: { title: string; side?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} className="min-w-0">
      <div className="mb-2 flex h-7 items-center justify-between gap-4">
        <h2 className="font-medium">{title}</h2>
        {side}
      </div>
      <div className="divide-y rounded-xl border bg-card">{children}</div>
    </section>
  )
}

function Setting({ title, text, children }: { title: string; text: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex min-h-16 items-center justify-between gap-6 px-4 py-3">
      <div className="min-w-0">
        <div className="font-medium">{title}</div>
        <div className="mt-0.5 text-xs text-muted-foreground">{text}</div>
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  )
}

function CopyButton({ label, text, copied }: { label: string; text: string; copied: string }) {
  return (
    <Button
      variant="outline"
      onClick={() => {
        if (copyText(text)) toast(copied, { description: text })
        else toast.error('SpaceVibe could not write to the clipboard.', { description: text })
      }}
    >
      <ClipboardCopy strokeWidth={1.75} />
      {label}
    </Button>
  )
}

const LOGIN_TEXT: Record<LoginItem, string> = {
  on: 'SpaceVibe opens when you log in to this Mac',
  off: 'SpaceVibe opens only when you open it',
  approval: 'Waiting for macOS. Allow SpaceVibe in System Settings › General › Login Items',
  unavailable: 'Only the installed Mac app can open at login',
}

// While macOS waits for the person's approval the switch is on: SpaceVibe is on the list, and the switch takes it off again.
function OpenAtLogin({ item }: { item: LoginItemState }) {
  const { value, error } = item
  return (
    <Setting
      title="Open at login"
      text={
        error ? (
          <span className="text-destructive-text">{error}</span>
        ) : (
          <span className={cn(value === 'approval' && 'text-warn-text')}>{value ? LOGIN_TEXT[value] : 'Reading…'}</span>
        )
      }
    >
      <Switch
        aria-label="Open at login"
        checked={value === 'on' || value === 'approval'}
        disabled={value === null || value === 'unavailable'}
        onCheckedChange={(on) => void item.set(on)}
      />
    </Setting>
  )
}

function Change({ row, now, busy, onUndo }: { row: ChangeRow; now: Date; busy: boolean; onUndo: () => void }) {
  const Icon = ICONS[row.kind]
  const when = `${longSpan(now.getTime() - Date.parse(row.entry.at))} ago`
  return (
    <li className={cn('group/change flex h-10 items-center gap-3 rounded-lg px-2.5', !row.undone && 'hover:bg-raised')}>
      <Icon className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden />
      <span className={cn('min-w-0 flex-1 truncate', row.undone && 'text-muted-foreground line-through')} title={row.text}>
        {row.text}
      </span>
      {row.undone ? (
        <Short icon={<Undo2 />} hint={`Undone. Changed ${when}`} muted>
          Undone
        </Short>
      ) : (
        // The age and Undo share one place: the button shows under the pointer and on keyboard focus.
        <span className="grid shrink-0 items-center justify-items-end *:[grid-area:1/1]">
          <span className={cn(!busy && 'group-hover/change:invisible group-has-[button:focus-visible]/change:invisible')}>
            <Short icon={<Clock />} hint={when} muted>
              {row.age}
            </Short>
          </span>
          <Button
            variant="outline"
            size="xs"
            className="opacity-0 group-hover/change:not-disabled:opacity-100 focus-visible:opacity-100 disabled:opacity-0"
            aria-label={`Undo: ${row.text}`}
            disabled={busy}
            onClick={(e) => e.detail < 2 && onUndo()}
          >
            <Undo2 strokeWidth={1.75} />
            Undo
          </Button>
        </span>
      )}
    </li>
  )
}

// The Settings page (LB7): what SpaceVibe changed, with an Undo for each change, and the few facts about its own set-up. It
// shows no control for what is not built yet: updates, the session widget and the countdown lead.
export function SettingsPage({ loadout, identity, now, onOpen }: { loadout: Loadout; identity: AppIdentity | null; now: Date; onOpen: (page: PageKey) => void }) {
  const { changes, reading, refresh } = useSettings(loadout.busy)
  const login = useLoginItem()
  const guide = useGuide()
  const [all, setAll] = useState(false)
  const [asking, setAsking] = useState<ChangeRow | null>(null)
  const rows = changeRows(changes.value ?? [], now)
  const shown = all ? rows : rows.slice(0, FIRST)
  // The core tells the folder's name; it stands in the home unless SPACEVIBE_HOME moves it, which only development does.
  const dataDir = identity && `${identity.home}/${identity.identity.dataDir}`
  const at = reading.value?.at ?? null
  // A capture that has read nothing yet can still be removed.
  const capturing = rows.find((r) => /^(Enabled|Disabled) Claude limit capture$/.test(r.text) && !r.undone)?.kind === 'added'

  return (
    <>
      <PageHeader page="settings" />
      <GuidedPage panel={guide.open && <SettingsGuide guide={guide} onOpen={onOpen} />}>
        <div className="@container/settings flex flex-col gap-5">
          <PageTitle title="Settings" text="What SpaceVibe changed, with Undo, and how SpaceVibe itself is set up">
            <GuideButton guide={guide} />
          </PageTitle>
          <div className="grid items-start gap-6 @[860px]/settings:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="flex min-w-0 flex-col gap-6">
              <Section title="Limits">
                <Setting
                  title="Claude Code status line"
                  text={reading.error ? <span className="text-destructive-text">{reading.error}</span> : reading.value === null ? 'Reading…' : at === null ? 'No reading yet' : `Last reading ${readingAge(at, now)} ago`}
                >
                  {(at !== null || capturing) && dataDir && <CopyButton label="Copy Remove Command" text={removeCommand(dataDir)} copied="Copied. Run it in a terminal to stop the readings" />}
                </Setting>
              </Section>
              <Section title="On this Mac">
                <OpenAtLogin item={login} />
                <Setting title="SpaceVibe's own folder" text={<span className="font-mono text-2xs break-all">{dataDir ? shortPath(dataDir, identity.home) : '…'}</span>}>
                  {dataDir && <CopyButton label="Copy Path" text={dataDir} copied="Copied the path" />}
                </Setting>
              </Section>
            </div>
            <Section
              title="Changes"
              side={
                rows.length > FIRST && (
                  <Button variant="ghost" size="xs" aria-expanded={all} onClick={() => setAll(!all)}>
                    {all ? 'Show Fewer' : `Show All ${rows.length}`}
                    {!all && <ArrowRight strokeWidth={1.75} />}
                  </Button>
                )
              }
            >
              {changes.error ? (
                <div className="flex flex-col items-start gap-3 p-4">
                  <p className="text-destructive-text">{changes.error}</p>
                  <Button variant="outline" onClick={() => void refresh()}>
                    Try Again
                  </Button>
                </div>
              ) : changes.value === null ? (
                <p className="p-4 text-muted-foreground">Reading changes…</p>
              ) : rows.length === 0 ? (
                <p className="p-4 text-muted-foreground">No changes yet. What SpaceVibe writes shows here, with Undo.</p>
              ) : (
                <ul className="p-1.5">
                  {shown.map((row) => (
                    <Change key={row.entry.id} row={row} now={now} busy={loadout.busy} onUndo={() => (row.asks ? setAsking(row) : void loadout.undo(row.entry))} />
                  ))}
                </ul>
              )}
              <p className="px-4 py-3 text-xs text-muted-foreground">Kept for 200 changes or 30 days</p>
            </Section>
          </div>
          <Origin>{identity ? `SpaceVibe ${identity.core.version} · ` : ''}no account, no telemetry</Origin>
        </div>
      </GuidedPage>
      {asking && <UndoDialog row={asking} onClose={() => setAsking(null)} onUndo={() => void loadout.undo(asking.entry)} />}
    </>
  )
}
