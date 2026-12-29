// What every equipment page says around its list: a title alone, what could not be read, and an empty filter.
import { useMemo, type ReactNode } from 'react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { coreText } from '../core-text'
import type { Loadout } from '../loadout'
import { groupProblems } from '../problem-groups'
import { shortPath } from './item-rows'

export const dayText = (day: string) => new Date(day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

export function Note({ title, text, action }: { title: string; text?: string; action?: { label: string; run: () => void } }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <h1 className="text-xl font-medium">{title}</h1>
      {text && <p className="text-muted-foreground">{text}</p>}
      {action && (
        <Button variant="outline" className="mt-3" onClick={action.run}>
          {action.label}
        </Button>
      )}
    </div>
  )
}

// The head of a page: its name over what it is for (GD2), and its buttons beside them.
export function PageTitle({ title, text, children }: { title: string; text: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-6">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-xl font-medium">{title}</h1>
        <p className="text-muted-foreground">{text}</p>
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  )
}

// Under the list: where its figures come from, because the line under the title says what the page is for (GD2).
export const Origin = ({ children }: { children: ReactNode }) => <p className="px-3 text-xs text-muted-foreground tabular-nums">{children}</p>

export const problemsOf = ({ rows, usage }: Loadout): string[] => [...(rows ? [...rows.problems, ...rows.extraProblems] : []), ...(usage?.problems ?? [])]

// The core's sentences hold absolute paths, so each path in one is shortened on its own.
export const sentence = (text: string, home: string | null) => coreText(text).replace(/\/[^\s,;:"']+/g, (path) => shortPath(path, home))

// Every file the core could not use, one entry per thing to repair, each with the way to where it is repaired.
export function Problems({ problems, home }: { problems: string[]; home: string | null }) {
  const groups = useMemo(() => groupProblems(problems, home), [problems, home])
  if (groups.length === 0) return null
  return (
    <ul className="flex max-h-60 flex-col gap-3 overflow-y-auto rounded-xl border bg-card px-4 py-3 text-xs text-muted-foreground" aria-label="Could not be read">
      {groups.map((p) => {
        const [before, after = ''] = p.title.split('{0}')
        const several = p.paths.length > 1
        return (
          <li key={p.key} className="flex items-start gap-2">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-warn" aria-hidden />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5 py-0.75 break-words">
              <p className={cn(p.cause !== 'other' && 'text-foreground')}>
                {sentence(before, home)}
                {p.title.includes('{0}') && shortPath(p.paths[0], home)}
                {sentence(after, home)}
              </p>
              {p.text && <p>{p.text}</p>}
              {several && (
                <ul className="flex flex-col">
                  {p.paths.map((path) => (
                    <li key={path} className="flex items-center justify-between gap-3">
                      <span className="min-w-0 break-words">{shortPath(path, home)}</span>
                      {p.cause === 'denied' && <ShowInFinder path={path} home={home} />}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {p.cause === 'blocked' ? (
              <Button variant="outline" size="xs" onClick={() => void window.winch.openPrivacySettings()}>
                Open System Settings
              </Button>
            ) : (
              p.paths.length === 1 && <ShowInFinder path={p.paths[0]} home={home} />
            )}
          </li>
        )
      })}
    </ul>
  )
}

function ShowInFinder({ path, home }: { path: string; home: string | null }) {
  return (
    <Button variant="outline" size="xs" aria-label={`Show ${shortPath(path, home)} in Finder`} onClick={() => void window.winch.showInFinder(path)}>
      Show in Finder
    </Button>
  )
}

// The lines above the list: a failed read, a failed scan, and every file the core could not use.
export function Notices({ loadout, problems, home }: { loadout: Loadout; problems: string[]; home: string | null }) {
  return (
    <>
      {loadout.loadError && (
        <div className="flex items-center gap-3">
          <p className="text-destructive-text">This list may be out of date. {loadout.loadError}</p>
          <Button variant="outline" onClick={() => void loadout.reload()}>
            Try Again
          </Button>
        </div>
      )}
      {loadout.scanError && !loadout.scanning && (
        <div className="flex items-center gap-3">
          <p className="text-destructive-text">{loadout.scanError}</p>
          <Button variant="outline" onClick={() => void loadout.rescan()}>
            Scan Again
          </Button>
        </div>
      )}
      <Problems problems={problems} home={home} />
    </>
  )
}

export function NoMatch({ noun, onClear }: { noun: string; onClear: () => void }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-xl border bg-card p-4">
      <p className="text-muted-foreground">No {noun} matches this filter.</p>
      <Button variant="outline" onClick={onClear}>
        Clear Filters
      </Button>
    </div>
  )
}
