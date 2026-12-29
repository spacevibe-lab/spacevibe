import { useId } from 'react'

// SpaceVibe's own mark, an eclipse in champagne (`--brand-*` in globals.css). The drawing is the one of
// Resources/AppIcon-small.svg: never redraw it.
export function BrandMark({ className }: { className?: string }) {
  const id = useId()
  return (
    <svg className={className} viewBox="-92 -83 176 177" aria-hidden>
      <linearGradient id={id} x1="1" y1="0" x2="0" y2="1">
        <stop stopColor="var(--brand-from)" />
        <stop offset="1" stopColor="var(--brand-to)" />
      </linearGradient>
      <path fill={`url(#${id})`} d="M-92 6A88 88 0 1 1 84 6A88 88 0 1 1-92 6ZM-84 14A70 70 0 1 0 56 14A70 70 0 1 0-84 14Z" />
      <circle className="fill-brand-point" cx="58" cy="-58" r="25" />
    </svg>
  )
}
