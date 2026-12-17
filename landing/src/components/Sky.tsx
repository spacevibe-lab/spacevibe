// The drifting stars and loop trails behind the hero. The positions come from
// a seeded generator, so every build draws the same sky.

import { STAR_PATH } from "./brand";

const STAR_VIEW_BOX = "190 50 132 164";

/** Tiny seeded generator (a linear congruential sequence). */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 9301 + 49297) % 233280;
    return state / 233280;
  };
}

const LAYERS = [
  { name: "far", count: 26 },
  { name: "mid", count: 12 },
  { name: "near", count: 6 },
] as const;

function buildLayers() {
  const random = seededRandom(7);
  return LAYERS.map(({ name, count }) => ({
    name,
    points: Array.from({ length: count }, () => [random() * 50, random() * 96] as const),
  }));
}

// A fading copy of the logo's loop line.
const TRAILS = [
  { x: 66, y: 6, delay: 0 },
  { x: 82, y: 22, delay: 5 },
  { x: 58, y: 30, delay: 10 },
] as const;

export function Sky() {
  return (
    <div className="sky" id="hero-sky" aria-hidden="true">
      {buildLayers().map(({ name, points }) => (
        <div key={name} className={`layer ${name}`}>
          {[0, 50].flatMap((offset) =>
            points.map(([x, y]) => (
              <svg
                key={`${offset}-${x}-${y}`}
                viewBox={STAR_VIEW_BOX}
                style={{ left: `${(offset + x).toFixed(2)}%`, top: `${y.toFixed(1)}%` }}
              >
                <path d={STAR_PATH} />
              </svg>
            )),
          )}
        </div>
      ))}
      {TRAILS.map(({ x, y, delay }) => (
        <svg
          key={`${x}-${y}`}
          className="trail"
          viewBox="0 0 120 64"
          style={{ left: `${x}%`, top: `${y}%` }}
        >
          <path
            pathLength="1"
            style={{ animationDelay: `${delay}s` }}
            d="M2 52 C30 52 44 30 58 30 C72 30 72 14 64 14 C56 14 56 30 68 30 C84 30 96 12 118 8"
          />
        </svg>
      ))}
    </div>
  );
}
