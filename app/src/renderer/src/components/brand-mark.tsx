// SpaceVibe's own mark, a planet in four slices, each in its own colour (`--brand-*` in globals.css). The drawing is the one of
// Resources/AppIcon-small.svg: never redraw it.
const SLICES = [
  { colour: 'fill-brand-1', path: 'M20-100H20A100 100 0 0 1 100.74-59H-60.74A100 100 0 0 1 20-100Z' },
  { colour: 'fill-brand-2', path: 'M-108.27-47H68.27A100 100 0 0 1 79.82-6H-119.82A100 100 0 0 1-108.27-47Z' },
  { colour: 'fill-brand-3', path: 'M-79.82 6H119.82A100 100 0 0 1 108.27 47H-68.27A100 100 0 0 1-79.82 6Z' },
  { colour: 'fill-brand-4', path: 'M-100.74 59H60.74A100 100 0 0 1-20 100H-20A100 100 0 0 1-100.74 59Z' },
]

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="-119.82 -100 239.64 200" aria-hidden>
      {SLICES.map((s) => (
        <path key={s.colour} className={s.colour} d={s.path} />
      ))}
    </svg>
  )
}
