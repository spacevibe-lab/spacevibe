// ⌘F and ⌘Z, sent by the menu bar (src/main/menu.ts). In a field ⌘Z undoes the typing, everywhere else the newest change
// SpaceVibe wrote; under a dialog or an open menu neither reaches the page behind it.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { JournalEntryRef } from '@shared/wire'
import { UNDO_MS, type Loadout } from './loadout'
import { changeRows, type ChangeRow } from './settings/settings-rows'

const FIELD = 'textarea, input:not([type=checkbox], [type=radio], [type=button], [type=range])'
const COVER = '[role=dialog], [role=alertdialog], [role=menu]'

const isTyping = () => document.activeElement?.matches(FIELD) ?? false
const isCovered = () => document.querySelector(COVER) !== null

export function useMenu({ latest, undo }: Loadout): { asking: ChangeRow | null; close: () => void } {
  const [asking, setAsking] = useState<ChangeRow | null>(null) // the change whose Undo needs a yes
  const [typing, setTyping] = useState(isTyping)
  const newest = useRef<JournalEntryRef | null>(latest)

  useEffect(() => {
    newest.current = latest
  }, [latest])

  // `focusout` alone comes before the next element has the focus, so both are read a moment later.
  useEffect(() => {
    const onFocus = () => queueMicrotask(() => setTyping(isTyping()))
    document.addEventListener('focusin', onFocus)
    document.addEventListener('focusout', onFocus)
    return () => {
      document.removeEventListener('focusin', onFocus)
      document.removeEventListener('focusout', onFocus)
    }
  }, [])

  const label = latest?.label ?? null
  useEffect(() => {
    window.winch.setMenuUndo(typing ? { kind: 'typing' } : label === null ? null : { kind: 'change', label })
  }, [typing, label])

  useEffect(
    () =>
      window.winch.onMenu((command) => {
        if (command === 'undo' && isTyping()) return void document.execCommand('undo')
        if (isCovered()) return
        if (command === 'find') {
          // The large field is the one over a page's list; Limits, Inbox, Storage, Agents and Settings have none.
          const field = document.querySelector<HTMLInputElement>('main [data-slot=input-group][data-size=lg] input')
          field?.focus()
          field?.select()
          return
        }
        const entry = newest.current
        if (!entry) return
        const now = new Date()
        const [row] = changeRows([entry], now)
        if (row.asks && now.getTime() - Date.parse(entry.at) > UNDO_MS) setAsking(row)
        else void undo(entry)
      }),
    [undo],
  )

  return { asking, close: useCallback(() => setAsking(null), []) }
}
