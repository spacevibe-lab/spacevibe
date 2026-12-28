// Keeps the keyboard on the page's list. The browser drops the focus to the page itself when the element that had it goes
// away or is turned off, and from there the arrow keys do nothing and Tab starts over at the sidebar.
import { useCallback, useEffect, useRef } from 'react'

export const COVER = '[role=dialog], [role=alertdialog], [role=menu]'

// Rules has a listbox for each file and marks the one the keyboard was in; a finding of the Inbox is a button of its own.
// `byKey`: a shortcut asked for it. The browser takes ⌘ with a digit for no use of the keyboard and would not show the focus.
export function focusList(byKey?: boolean): boolean {
  if (document.querySelector(COVER)) return false
  const main = document.querySelector('main')
  const list = main?.querySelector<HTMLElement>('[role="listbox"][data-here="true"]') ?? main?.querySelector<HTMLElement>('[role="listbox"], [data-finding] [data-open]')
  list?.focus({ preventScroll: true, ...(byKey && { focusVisible: true }) })
  return list != null
}

// A page with no list, or none yet: Tab goes on into the page from here. It can take the focus only while it has it, or a
// click on an empty part of the page would put the focus there too.
function focusMain(byKey: boolean) {
  const main = document.querySelector('main')
  if (!main) return
  main.tabIndex = -1
  main.addEventListener('blur', () => main.removeAttribute('tabindex'), { once: true })
  main.focus({ preventScroll: true, ...(byKey && { focusVisible: true }) })
}

// Panels, dialogs, toasts and the Inbox give the focus back by themselves where they can; what they leave behind comes
// here after this many ms.
const LAST_IN_LINE_MS = 50

// Returns what says how the next page is opened, called before it is. From the sidebar's own keys the focus stays in the
// sidebar, to go on to the next page; without a call it was a click.
export function useFocus(page: string): (how: 'shortcut' | 'sidebar') => void {
  const opened = useRef(page)
  const by = useRef<'shortcut' | 'sidebar' | null>(null)

  useEffect(() => {
    if (opened.current === page) return
    opened.current = page
    const byKey = by.current === 'shortcut'
    if (by.current !== 'sidebar' && !focusList(byKey)) focusMain(byKey)
    by.current = null
  }, [page])

  useEffect(() => {
    let had = false // something had the focus, and no press of the pointer took it away
    let timer: number | undefined
    const lost = () => had && (document.activeElement === document.body || document.activeElement?.tagName === 'MAIN')
    const onFocus = () => void (had = true)
    const onPointer = () => void (had = false)
    const observer = new MutationObserver(() => {
      if (timer !== undefined || !lost()) return
      timer = window.setTimeout(() => {
        timer = undefined
        if (lost()) focusList()
      }, LAST_IN_LINE_MS)
    })
    document.addEventListener('focusin', onFocus)
    document.addEventListener('pointerdown', onPointer, true)
    observer.observe(document.body, { childList: true, subtree: true, attributeFilter: ['disabled'] })
    return () => {
      window.clearTimeout(timer)
      observer.disconnect()
      document.removeEventListener('focusin', onFocus)
      document.removeEventListener('pointerdown', onPointer, true)
    }
  }, [])

  return useCallback((how) => void (by.current = how), [])
}
