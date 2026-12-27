import { useState } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Checkbox } from '@/components/ui/checkbox'
import { UNDO_TEXT } from '../loadout'
import { planBatch, rowNames, type BatchRemoval } from './batch'
import { canRemove, holds, type Copies, type ItemRow } from './item-rows'
import type { KindWords } from './kind-words'

const list = new Intl.ListFormat('en', { type: 'conjunction' })

// The picked rows a removal leaves alone, by the reason.
export function StaysList({ stays }: { stays: { row: { name: string }; why: string }[] }) {
  if (stays.length === 0) return null
  return (
    <div className="flex flex-col gap-2 text-xs text-muted-foreground">
      <span id="rows-that-stay">Not removed ({stays.length})</span>
      <ul className="rounded-lg border" aria-labelledby="rows-that-stay">
        {[...Map.groupBy(stays, (s) => s.why)].map(([reason, own]) => (
          <li key={reason} className="flex flex-col gap-0.5 border-b px-3 py-2 wrap-anywhere last:border-b-0">
            <span className="text-sm text-foreground">{rowNames(own.map((s) => s.row))}</span>
            <span>{reason[0].toUpperCase() + reason.slice(1)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

// Asks which agents lose the picked rows, and lists every path that goes and every row that stays. With more than one agent
// nothing is ticked at first, as for one row (RD-R11).
export function RemoveManyDialog({ rows, copies, words, busy, short, onClose, onRemove }: {
  rows: ItemRow[]
  copies: Copies
  words: KindWords
  busy: boolean
  short: (path: string) => string
  onClose: () => void
  onRemove: (batch: BatchRemoval) => void
}) {
  const agents = (rows[0]?.slots ?? []).map((s) => s.agent)
  const nameOf = (id: string) => agents.find((a) => a.id === id)?.name ?? id
  const removable = rows.filter(canRemove)
  const choices = agents.map((agent) => ({ agent, count: rows.filter((r) => r.slots.some((s) => s.agent.id === agent.id && holds(s))).length })).filter((c) => removable.some((r) => r.slots.some((s) => s.agent.id === c.agent.id && holds(s))))
  const [ticked, setTicked] = useState<string[]>(() => (choices.length === 1 ? [choices[0].agent.id] : []))
  // The list can refresh under the open dialog, so a tick counts only while its agent still has one of the rows.
  const asked = choices.map((c) => c.agent.id).filter((id) => ticked.includes(id))
  const batch = planBatch(rows, copies, asked, nameOf)
  const { going, stays, nowhere } = batch
  const chosen = asked.length > 0
  const said = (n: number) => `${n} ${n === 1 ? words.one : words.many}`
  const them = going.length === 1 ? 'it' : 'them'
  const unsure = [...new Set(going.flatMap(({ plan }) => plan.unsure))]
  const loses = asked.filter((id) => !unsure.includes(id) && going.some(({ plan }) => plan.agents.includes(id)))

  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove {said(going.length || removable.length)}?</AlertDialogTitle>
          <AlertDialogDescription>
            {!chosen && 'Choose where to remove them from. '}
            {loses.length > 0 && `${list.format(loses.map(nameOf))} will no longer have ${them}. `}
            {nowhere > 0 && `${nowhere === going.length ? (nowhere === 1 ? 'It is' : 'They are') : `${nowhere} of them ${nowhere === 1 ? 'is' : 'are'}`} then in no agent. `}
            {unsure.length > 0 && `${list.format(unsure.map(nameOf))} may still have ${them}, because some of ${unsure.length === 1 ? 'its' : 'their'} files could not be read. `}
            {UNDO_TEXT}.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {choices.length > 1 && (
          <div className="flex flex-col gap-2">
            {choices.map(({ agent, count }) => (
              <label key={agent.id} className="flex items-center gap-2">
                <Checkbox checked={asked.includes(agent.id)} onCheckedChange={(on) => setTicked(on ? [...asked, agent.id] : asked.filter((id) => id !== agent.id))} />
                {agent.name}
                <span className="text-muted-foreground tabular-nums">has {count}</span>
              </label>
            ))}
          </div>
        )}
        {chosen && (
          <div className="scroll-fade-b flex max-h-[40vh] min-w-0 flex-col gap-3 overflow-y-auto text-xs text-muted-foreground">
            {going.length > 0 && (
              <div className="flex flex-col gap-2">
                <span id="rows-to-remove">{words.column}s to remove ({going.length})</span>
                <ul className="rounded-lg border" aria-labelledby="rows-to-remove">
                  {going.map(({ row, plan }) => (
                    <li key={row.key} className="flex flex-col gap-0.5 border-b px-3 py-2 wrap-anywhere last:border-b-0">
                      <span className="text-sm text-foreground">{row.name}</span>
                      {plan.paths.map((path) => (
                        <span key={path} className="font-mono">{short(path)}</span>
                      ))}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <StaysList stays={stays} />
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel size="lg">Cancel</AlertDialogCancel>
          <AlertDialogAction size="lg" disabled={busy || going.length === 0} onClick={() => onRemove(batch)}>
            Remove
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
