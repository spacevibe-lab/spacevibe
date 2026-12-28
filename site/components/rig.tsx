import { Shot } from "./shot";

const WRAPS = Array.from({ length: 24 }, (_, i) => 118 + i * 11);

/**
 * The hero's picture: a winch under a beam, its cable, and the app hanging from the hook. On load the drum turns once
 * and lifts the window into place; `.hoist` moves in globals.css, and nothing moves under reduced motion.
 */
export function Rig() {
  return (
    <div className="rig">
      <svg className="rig-winch" viewBox="0 0 460 400" aria-hidden="true">
        <defs>
          <clipPath id="under-drum"><rect x="0" y="92" width="460" height="400" /></clipPath>
          <clipPath id="drum"><rect x="126" y="46" width="208" height="92" /></clipPath>
          <linearGradient id="steel" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fdfdfa" />
            <stop offset="0.45" stopColor="#c3c4bc" />
            <stop offset="1" stopColor="#74756d" />
          </linearGradient>
        </defs>

        {/* the cable and all it carries; drawn first, so the cable leaves from behind the drum's front */}
        <g clipPath="url(#under-drum)">
          <g className="hoist">
            <path d="M230 -40V214" stroke="var(--ink)" strokeWidth="6" />
            <path d="M228.5 -40V214" stroke="#8d8e85" strokeWidth="1.5" strokeDasharray="5 4" />
            {/* slings, behind the hook */}
            <path d="M230 326L62 396M230 326L398 396" stroke="var(--ink)" strokeWidth="6" strokeLinecap="round" />
            {/* the hook block */}
            <rect x="198" y="204" width="64" height="62" rx="10" fill="var(--ink)" />
            <path d="M198 214a10 10 0 0 1 10-10h12v62h-12a10 10 0 0 1-10-10z" fill="#45443a" />
            <circle cx="230" cy="235" r="17" fill="url(#steel)" />
            <circle cx="230" cy="235" r="6" fill="var(--ink)" />
            <rect x="221" y="264" width="18" height="16" fill="#74756d" />
            {/* the hook */}
            <path d="M230 278v10c0 9 23 12 23 32a24 24 0 0 1-48 2" fill="none" stroke="var(--ink)" strokeWidth="15" strokeLinecap="round" />
            <path d="M227 280v9c0 9 22 13 22 31" fill="none" stroke="#6b6a5e" strokeWidth="3" strokeLinecap="round" />
            <path d="M205 316L229 292" stroke="var(--latch)" strokeWidth="6" strokeLinecap="round" />
            {/* lifting lugs on the window */}
            <path d="M46 400v-8a16 16 0 0 1 32 0v8zM382 400v-8a16 16 0 0 1 32 0v8z" fill="var(--ink)" />
            <circle cx="62" cy="392" r="5" fill="#c3c4bc" /><circle cx="398" cy="392" r="5" fill="#c3c4bc" />
          </g>
        </g>

        {/* hangers, motor and drum */}
        <path d="M92 0h22v60H92zM346 0h22v60h-22z" fill="var(--ink)" />
        <rect x="366" y="52" width="74" height="80" rx="10" fill="var(--ink)" />
        <path d="M382 64v56M395 64v56M408 64v56M421 64v56" stroke="#5a594d" strokeWidth="5" strokeLinecap="round" />
        <rect x="126" y="46" width="208" height="92" fill="url(#steel)" />
        <g clipPath="url(#drum)">
          <g className="wraps">
            {WRAPS.map((x) => <path key={x} d={`M${x - 11} 42L${x - 3} 142`} stroke="var(--ink)" strokeWidth="6.5" />)}
            {WRAPS.map((x) => <path key={x} d={`M${x - 12} 42L${x - 9.6} 72`} stroke="#8d8e85" strokeWidth="1.8" />)}
          </g>
          <rect x="126" y="112" width="208" height="26" fill="var(--ink)" opacity="0.35" />
        </g>
        <rect x="88" y="26" width="38" height="132" rx="9" fill="var(--ink)" />
        <rect x="334" y="26" width="38" height="132" rx="9" fill="var(--ink)" />
        <path d="M95 35v114M341 35v114" stroke="#5a594d" strokeWidth="4" strokeLinecap="round" />
        {/* the crank, on the near side */}
        <rect x="62" y="82" width="28" height="20" fill="#74756d" />
        <rect x="46" y="70" width="20" height="96" rx="10" fill="var(--ink)" />
        <rect x="10" y="144" width="42" height="18" rx="9" fill="var(--latch)" />
      </svg>
      <div className="window hoist">
        <span className="lights" aria-hidden="true"><i /><i /><i /></span>
        <Shot
          name="inbox"
          phone="inbox-phone"
          eager
          alt="The Inbox in Winch. It lists 14 findings, such as two hooks whose script is missing, a hook with 6 errors in 274 runs, a rule that allows every file read without asking, and 5 skills Codex lacks."
        />
      </div>
    </div>
  );
}
