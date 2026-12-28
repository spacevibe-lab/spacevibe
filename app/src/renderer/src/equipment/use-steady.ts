import { useCallback, useLayoutEffect, useRef } from 'react'

// A handler that stays the same function while what it does moves on, so that a memoized row is not drawn again for it.
// For events only: called while drawing, it would answer from the last draw.
export function useSteady<A extends unknown[]>(run: (...args: A) => void): (...args: A) => void {
  const latest = useRef(run)
  useLayoutEffect(() => {
    latest.current = run
  })
  return useCallback((...args: A) => latest.current(...args), [])
}
