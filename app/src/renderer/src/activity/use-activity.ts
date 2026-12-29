// The Activity report while its page is open and can be seen: one full report from `activity.subscribe`, then a new full one
// whenever something changed. The core reads nothing once the page is left or its window is hidden, minimized or covered.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { CoreFailure } from '@shared/methods'
import type { ActivityReport } from '@shared/wire'

export interface ActivityState {
  report: ActivityReport | null
  error: string | null
  refresh(): Promise<void>
}

export function useActivity(): ActivityState {
  const [report, setReport] = useState<ActivityReport | null>(null)
  const [error, setError] = useState<string | null>(null)
  const open = useRef(false) // the page is open and its window can be seen

  const refresh = useCallback(async () => {
    if (!open.current) return
    try {
      const first = await window.winch.call<ActivityReport>('activity.subscribe')
      if (!open.current) return
      setReport(first)
      setError(null)
    } catch (failure) {
      if (open.current) setError((failure as Partial<CoreFailure>)?.message ?? 'SpaceVibe could not reach its core.')
    }
  }, [])

  useEffect(() => {
    const off = window.winch.on('activity/report', (next) => {
      setReport(next as ActivityReport)
      setError(null)
    })
    const leave = () => {
      open.current = false
      window.winch.call('activity.unsubscribe').catch(() => {}) // a core that is gone polls nothing
    }
    // The last report stays on the page while the window is hidden, and a fresh one replaces it when the window is back.
    const follow = () => {
      if (document.hidden) return leave()
      open.current = true
      void refresh()
    }
    follow()
    document.addEventListener('visibilitychange', follow)
    return () => {
      document.removeEventListener('visibilitychange', follow)
      off()
      leave()
    }
  }, [refresh])

  return { report, error, refresh }
}
