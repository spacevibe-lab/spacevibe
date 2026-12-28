import { useEffect, useRef } from 'react'

// Where the keyboard is in a list, as an index of `keys`: on the selected row (while rows are
// picked, the one the keys went to), else on the one selected last. Once that row
// has left the list the place is the next row under it that is still there, else the one above it, and the row takes the
// place back when an Undo returns it. A list nobody has used yet starts at its first row.
export function useCursor(keys: string[], selected: string | null): number {
  const last = useRef<{ key: string; keys: string[] } | null>(null) // `keys` as they stood when `key` was last among them
  const key = selected !== null && keys.includes(selected) ? selected : last.current?.key
  const at = key === undefined ? -1 : keys.indexOf(key)
  useEffect(() => {
    if (key !== undefined && at >= 0) last.current = { key, keys }
  })
  if (at >= 0 || !last.current) return Math.max(at, 0)
  const before = last.current.keys
  const gone = before.indexOf(last.current.key)
  const stays = (k: string) => keys.includes(k)
  const next = before.slice(gone + 1).find(stays) ?? before.slice(0, gone).findLast(stays)
  return next === undefined ? 0 : keys.indexOf(next)
}
