import { useId } from "react";

/**
 * The spacevibe logo: the eclipse (LR2-9) and the drawn word (LR2-3), taken as they are from the logo set. Never redraw it or set
 * the word in a font. The eclipse takes the --mark-* colours (globals.css), the word the text colour.
 */
const WORD = "M258.28-96H219.75A29.75 29.75 0 0 0 219.75-36.5H231.29A6.75 6.75 0 0 1 231.29-23H192.76V0H231.29A29.75 29.75 0 0 0 231.29-59.5H219.75A6.75 6.75 0 0 1 219.75-73H258.28ZM273.69-48A48 48 0 1 1 296.69-7.02V32.64H273.69ZM296.69-48A25 25 0 1 0 346.69-48 25 25 0 1 0 296.69-48ZM452.04-7.02A48 48 0 1 1 452.04-88.98V-96H475.04V0H452.04ZM402.04-48A25 25 0 1 0 452.04-48 25 25 0 1 0 402.04-48ZM579.87-62.26A48 48 0 1 0 579.87-33.74H554.57A25 25 0 1 1 554.57-62.26ZM682.77-39.26A48 48 0 1 0 678.88-27.3H649.59A25 25 0 0 1 612.15-39.26ZM612.15-56.74A25 25 0 0 1 659-56.74ZM688.52-96H714.28L735.56-28.75 756.84-96H782.6L749.82 0H721.3ZM791.95-96H814.95V0H791.95ZM791.95-130.04H814.95V-107.04H791.95ZM830.35-48A48 48 0 1 0 853.35-88.98V-130.04H830.35ZM853.35-48A25 25 0 1 1 903.35-48 25 25 0 1 1 853.35-48ZM1030.9-39.26A48 48 0 1 0 1027.01-27.3H997.72A25 25 0 0 1 960.28-39.26ZM960.28-56.74A25 25 0 0 1 1007.13-56.74Z";

function Eclipse() {
  const id = useId(); // each drawing carries its own gradient: one in a hidden drawing would not paint the others
  return (
    <>
      <linearGradient id={id} x1="1" y1="0" x2="0" y2="1">
        <stop stopColor="var(--mark-from)" />
        <stop offset="1" stopColor="var(--mark-to)" />
      </linearGradient>
      <path fill={`url(#${id})`} d="M-92 6A88 88 0 1 1 84 6A88 88 0 1 1-92 6ZM-84 14A70 70 0 1 0 56 14A70 70 0 1 0-84 14Z" />
      <circle cx="58" cy="-58" r="25" fill="var(--mark-point)" />
    </>
  );
}

export function SpacevibeLogo() {
  return (
    <svg className="spacevibe" viewBox="0 -130.04 1031.7 162.68" role="img" aria-label="spacevibe">
      <g transform="translate(77.28 -52.62) scale(0.84)"><Eclipse /></g>
      <path fill="currentColor" d={WORD} />
    </svg>
  );
}

/** The mark alone, for places where the logo would be under 24 px high. */
export function SpacevibeMark() {
  return (
    <svg className="spacevibe-mark" viewBox="-92 -83 176 177" role="img" aria-label="spacevibe">
      <Eclipse />
    </svg>
  );
}
