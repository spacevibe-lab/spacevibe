import { useId } from 'react'

// SpaceVibe's own mark, an astronaut in champagne (`--brand-*` in globals.css). The drawing is the one of
// Resources/AppIcon-small.svg: never redraw it.
export function BrandMark({ className }: { className?: string }) {
  const id = useId()
  return (
    <svg className={className} viewBox="-101 -90 202 178" aria-hidden>
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="-30" y1="-90" x2="30" y2="88">
        <stop stopColor="var(--brand-from)" />
        <stop offset="1" stopColor="var(--brand-to)" />
      </linearGradient>
      <g fill={`url(#${id})`}>
        <rect x="-101" y="-27" width="34" height="62" rx="15" />
        <rect x="67" y="-27" width="34" height="62" rx="15" />
        <path d="M0-90C56-90 86-54 86 0C86 58 54 88 0 88C-54 88-86 58-86 0C-86-54-56-90 0-90Z" />
      </g>
      <rect className="fill-brand-visor" x="-62" y="-44" width="124" height="88" rx="42" />
      <rect className="fill-brand-from" x="-33" y="-20" width="19" height="40" rx="9.5" />
      <rect className="fill-brand-from" x="14" y="-20" width="19" height="40" rx="9.5" />
    </svg>
  )
}
