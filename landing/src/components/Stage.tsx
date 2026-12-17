// A pastel "stage": a light backdrop that holds one or two floating app panels
// and a few four-point stars. Stages are a marketing showcase, not pixel copies
// of the app.

import type { ReactNode } from "react";

/** One four-point star: its path and its opacity. */
export type StageStar = readonly [path: string, opacity: string];

export function StageStars({ viewBox, stars }: { viewBox: string; stars: readonly StageStar[] }) {
  return (
    <svg
      className="pointer-events-none absolute inset-0 w-full h-full"
      preserveAspectRatio="none"
      viewBox={viewBox}
    >
      {stars.map(([d, opacity]) => (
        <path key={d} d={d} fill="#ffffff" fillOpacity={opacity} />
      ))}
    </svg>
  );
}

/** The backdrop gradient: the five variants in styles.css. */
export type StageTone = 1 | 2 | 3 | 4 | 5;

export function Stage({
  tone,
  className,
  children,
}: {
  tone: StageTone;
  /** Size and layout classes for where the stage sits. */
  className: string;
  children: ReactNode;
}) {
  return (
    <div
      aria-hidden="true"
      className={`pastel-stage pastel-stage-${tone} rounded-2xl border border-[rgba(255,255,255,0.08)] overflow-hidden relative ${className}`}
      inert
    >
      {children}
    </div>
  );
}
