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
import { holds } from '../equipment/item-rows'
import { StaysList } from '../equipment/RemoveManyDialog'
import { UNDO_TEXT } from '../loadout'
import { planMcpBatch, type McpBatch } from './mcp-batch'
import { isRemote, projectName, type McpRow, type McpSlot } from './mcp-rows'

const list = new Intl.ListFormat('en', { type: 'conjunction' })

const kindText = (slot: McpSlot) => {
  const d = slot.cell.definition ?? null
  const kind = isRemote(d) ? 'Remote server' : d?.transport === 'stdio' ? 'Local server' : 'Server'
  return d?.host ? `${kind} · ${d.host}` : kind
}

const carriesHidden = (slots: McpSlot[]) => slots.some((s) => s.cell.definition?.hidden.some((h) => !h.from))
// With a header of its own a remote server needs no sign-in.
const signingIn = (slots: McpSlot[]) => slots.filter((s) => isRemote(s.cell.definition ?? null) && !s.cell.definition!.hidden.some((h) => h.kind === 'header'))

// Asks which agents lose the server. Opened from Remove… with more than one agent, nothing is ticked (RD-R11); opened
// from a logo, `asked` holds that agent.
export function RemoveMcpDialog({ row, asked, projects, busy, short, onClose, onRemove }: {
  row: McpRow
  asked: string[]
  projects: string[]
  busy: boolean
  short: (text: string) => string
  onClose: () => void
  onRemove: (agentIds: string[]) => void
}) {
  const choices = row.slots.filter((s) => holds(s) && s.cell.removable)
  const [ticked, setTicked] = useState<string[]>(() => (choices.length === 1 ? [choices[0].agent.id] : asked))
  // The list can refresh under the open dialog, so a tick counts only while its agent still has the server.
  const going = choices.filter((s) => ticked.includes(s.agent.id))
  const ids = going.map((s) => s.agent.id)
  const where = row.server.source === 'local' ? ` in ${projectName(row.server.project!, projects, short)}` : ''
  const signsIn = signingIn(going)
  const text =
    going.length === 0
      ? `Choose where to remove it from. ${UNDO_TEXT}.`
      : [
          `${list.format(going.map((s) => s.agent.name))} will no longer have it${where}.`,
          carriesHidden(going) && 'Its hidden values go with it.',
          `${UNDO_TEXT}.`,
          signsIn.length > 0 && `SpaceVibe does not touch a sign-in ${list.format(signsIn.map((s) => s.agent.name))} may keep for it.`,
        ]
          .filter(Boolean)
          .join(' ')
  const title = `Remove ${row.name}?`
  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader className="min-w-0">
          <AlertDialogTitle className="max-w-full truncate" title={title}>{title}</AlertDialogTitle>
          <AlertDialogDescription className="wrap-anywhere">{text}</AlertDialogDescription>
        </AlertDialogHeader>
        {choices.length > 1 && (
          <div className="flex flex-col gap-2">
            {choices.map(({ agent }) => (
              <label key={agent.id} className="flex items-start gap-2">
                <Checkbox className="mt-0.5" checked={ids.includes(agent.id)} onCheckedChange={(on) => setTicked(on ? [...ids, agent.id] : ids.filter((id) => id !== agent.id))} />
                {agent.name}
              </label>
            ))}
          </div>
        )}
        {going.length > 0 && (
          // One light frame, so that what is listed reads as what goes and not as a command that will run.
          <div className="flex min-w-0 flex-col gap-2 text-xs text-muted-foreground">
            <span id="servers-to-remove">Entries to remove ({going.length})</span>
            <ul className="rounded-lg border" aria-labelledby="servers-to-remove">
              {going.map((slot) => (
                <li key={slot.agent.id} className="flex flex-col gap-0.5 border-b px-3 py-2 wrap-anywhere last:border-b-0">
                  <span className="text-foreground">{row.name}</span>
                  <span>{kindText(slot)}</span>
                  <span>
                    {slot.agent.name} · <span className="font-mono">{short(slot.cell.file ?? '')}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel size="lg">Cancel</AlertDialogCancel>
          <AlertDialogAction size="lg" disabled={busy || going.length === 0} onClick={() => onRemove(ids)}>
            Remove
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

// Asks which agents lose the picked servers, and lists every entry that goes and every server that stays. With more than one
// agent nothing is ticked at first, as for one server.
export function RemoveManyMcpDialog({ rows, projects, busy, short, onClose, onRemove }: {
  rows: McpRow[]
  projects: string[]
  busy: boolean
  short: (text: string) => string
  onClose: () => void
  onRemove: (batch: McpBatch) => void
}) {
  const removable = (s: McpSlot) => holds(s) && s.cell.removable
  const agents = (rows[0]?.slots ?? []).map((s) => s.agent)
  const choices = agents.map((agent) => ({ agent, count: rows.filter((r) => r.slots.some((s) => s.agent.id === agent.id && removable(s))).length })).filter((c) => c.count > 0)
  const [onlyOne] = useState(choices.length === 1)
  const [ticked, setTicked] = useState<string[]>(onlyOne ? [choices[0].agent.id] : [])
  // The list can refresh under the open dialog, so a tick counts only while its agent still has one of the servers.
  const asked = choices.map((c) => c.agent.id).filter((id) => ticked.includes(id))
  const batch = planMcpBatch(rows, asked)
  const { going, stays, nowhere, unsure } = batch
  const chosen = asked.length > 0
  const count = chosen ? going.length : rows.filter((r) => r.slots.some(removable)).length
  const them = going.length === 1 ? 'it' : 'them'
  const slots = going.flatMap((g) => g.slots)
  const named = (own: McpSlot[]) => list.format(agents.filter((a) => own.some((s) => s.agent.id === a.id)).map((a) => a.name))
  const signsIn = signingIn(slots)
  const text = chosen
    ? [
        `${named(slots)} will no longer have ${them}.`,
        nowhere > 0 && `${nowhere === going.length ? (nowhere === 1 ? 'It is' : 'They are') : `${nowhere} of them ${nowhere === 1 ? 'is' : 'are'}`} then in no agent.`,
        unsure.length > 0 && `${list.format(unsure)} may still have ${them}, because ${unsure.length === 1 ? 'its file' : 'their files'} could not be read.`,
        carriesHidden(slots) && `${going.length === 1 ? 'Its' : 'Their'} hidden values go with ${them}.`,
        `${UNDO_TEXT}.`,
        signsIn.length > 0 && `SpaceVibe does not touch a sign-in ${named(signsIn)} may keep for ${them}.`,
      ]
        .filter(Boolean)
        .join(' ')
    : `Choose where to remove them from. ${UNDO_TEXT}.`
  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove {count} {count === 1 ? 'server' : 'servers'}?</AlertDialogTitle>
          <AlertDialogDescription>{text}</AlertDialogDescription>
        </AlertDialogHeader>
        {/* A refresh can leave one agent of two. It keeps its box, and is never ticked for the person. */}
        {(choices.length > 1 || !onlyOne || !chosen) && (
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
            <div className="flex flex-col gap-2">
              <span id="servers-to-remove">Servers to remove ({going.length})</span>
              <ul className="rounded-lg border" aria-labelledby="servers-to-remove">
                {going.map(({ row, slots }) => (
                  <li key={row.key} className="flex flex-col gap-0.5 border-b px-3 py-2 wrap-anywhere last:border-b-0">
                    <span className="text-sm text-foreground">{row.name}</span>
                    {row.server.project && <span>Only in {projectName(row.server.project, projects, short)}</span>}
                    {slots.map((slot) => (
                      <span key={slot.agent.id}>
                        {slot.agent.name} · {kindText(slot)} · <span className="font-mono">{short(slot.cell.file ?? '')}</span>
                      </span>
                    ))}
                  </li>
                ))}
              </ul>
            </div>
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
