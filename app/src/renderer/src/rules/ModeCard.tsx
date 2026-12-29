import { Shield, ShieldAlert } from 'lucide-react'
import { cn } from 'cn'
import type { ModeWords } from './permission-mode'

export function ModeTitle({ words: { lead, mode, after, open } }: { words: ModeWords }) {
  return (
    <>
      {lead}
      {mode && <> <span className={cn('font-mono text-xs', open && 'text-warn-text')}>{mode}</span></>}
      {after && ` ${after}`}
    </>
  )
}

// The mode the global file starts Claude Code in: it decides where no rule does, and one mode makes the Allow rules moot.
export function ModeCard({ words }: { words: ModeWords }) {
  const Icon = words.open ? ShieldAlert : Shield
  return (
    <section aria-label="Permission mode" className="flex items-start gap-3 rounded-xl border bg-card px-4 py-3">
      <Icon className={cn('mt-0.5 size-4 shrink-0', words.open ? 'text-warn' : 'text-muted-foreground')} strokeWidth={1.75} aria-hidden />
      <div className="flex min-w-0 flex-col gap-0.5">
        <h2 className="font-medium"><ModeTitle words={words} /></h2>
        <p className="text-xs text-muted-foreground">{words.text}</p>
        <p className="text-xs text-muted-foreground">A project, managed settings or a command-line flag can choose another mode.</p>
      </div>
    </section>
  )
}
