import { useId } from "react";

/**
 * The spacevibe logo: the astronaut in champagne (LR2-9) and the drawn word (LR2-3), taken as they are from the logo set. Never
 * redraw it or set the word in a font. The astronaut takes the --mark-* colours (globals.css), the word the text colour.
 */
const WORD = "M278.28-96H239.75A29.75 29.75 0 0 0 239.75-36.5H251.29A6.75 6.75 0 0 1 251.29-23H212.76V0H251.29A29.75 29.75 0 0 0 251.29-59.5H239.75A6.75 6.75 0 0 1 239.75-73H278.28ZM293.69-48A48 48 0 1 1 316.69-7.02V32.64H293.69ZM316.69-48A25 25 0 1 0 366.69-48 25 25 0 1 0 316.69-48ZM472.04-7.02A48 48 0 1 1 472.04-88.98V-96H495.04V0H472.04ZM422.04-48A25 25 0 1 0 472.04-48 25 25 0 1 0 422.04-48ZM599.87-62.26A48 48 0 1 0 599.87-33.74H574.57A25 25 0 1 1 574.57-62.26ZM702.77-39.26A48 48 0 1 0 698.88-27.3H669.59A25 25 0 0 1 632.15-39.26ZM632.15-56.74A25 25 0 0 1 679-56.74ZM708.52-96H734.28L755.56-28.75 776.84-96H802.6L769.82 0H741.3ZM811.95-96H834.95V0H811.95ZM811.95-130.04H834.95V-107.04H811.95ZM850.35-48A48 48 0 1 0 873.35-88.98V-130.04H850.35ZM873.35-48A25 25 0 1 1 923.35-48 25 25 0 1 1 873.35-48ZM1050.9-39.26A48 48 0 1 0 1047.01-27.3H1017.72A25 25 0 0 1 980.28-39.26ZM980.28-56.74A25 25 0 0 1 1027.13-56.74Z";

function Astronaut() {
  const id = useId(); // each drawing carries its own gradient: one in a hidden drawing would not paint the others
  return (
    <>
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="-30" y1="-90" x2="30" y2="88">
        <stop stopColor="var(--mark-from)" />
        <stop offset="1" stopColor="var(--mark-to)" />
      </linearGradient>
      <g fill={`url(#${id})`}>
        <rect x="-101" y="-27" width="34" height="62" rx="15" />
        <rect x="67" y="-27" width="34" height="62" rx="15" />
        <path d="M0-90C56-90 86-54 86 0C86 58 54 88 0 88C-54 88-86 58-86 0C-86-54-56-90 0-90Z" />
      </g>
      <rect x="-62" y="-44" width="124" height="88" rx="42" fill="var(--mark-visor)" />
      <rect x="-33" y="-20" width="19" height="40" rx="9.5" fill="var(--mark-eyes)" />
      <rect x="14" y="-20" width="19" height="40" rx="9.5" fill="var(--mark-eyes)" />
    </>
  );
}

export function SpacevibeLogo() {
  return (
    <svg className="spacevibe" viewBox="0 -130.04 1051.7 162.68" role="img" aria-label="spacevibe">
      <g transform="translate(83.83 -47.17) scale(0.83)"><Astronaut /></g>
      <path fill="currentColor" d={WORD} />
    </svg>
  );
}

/** The mark alone, for places where the logo would be under 24 px high. */
export function SpacevibeMark() {
  return (
    <svg className="spacevibe-mark" viewBox="-101 -90 202 178" role="img" aria-label="spacevibe">
      <Astronaut />
    </svg>
  );
}
