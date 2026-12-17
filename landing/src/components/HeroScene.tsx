// Hero scene: three agent cards tethered to their sidebar rows in an app window.
// src/heroLoop.ts cycles it through four beats (running, Codex needs you,
// approved, done) by setting data-beat on #hero-scene; an element with class
// "v" shows only in the beats listed in its data-b. Every string is fixed
// sample data; nothing here reads the visitor's data.

import { Fragment, type ReactNode } from "react";
import { LOGO_PATH, STAR_PATH } from "./brand";
import { ProviderMark, type ProviderMarkKey } from "./ProviderMark";

const N = {
  p1: "api-server",
  p2: "web-app",
  fix: "Fix reconnect after sleep",
  rate: "Add rate limit headers",
  auth: "Migrate auth tests",
  diff: "Speed up diff render",
  dark: "Dark mode tokens",
  cmd: "bun run build",
  b1: "fix/reconnect-sleep",
  b2: "feat/rate-limit-headers",
  b3: "test/auth-fixtures",
  b4: "perf/diff-render",
  b5: "feat/dark-tokens",
};

type Provider = "claude" | "codex" | "opencode";

const PROVIDER: Record<Provider, { key: ProviderMarkKey; className: string }> = {
  claude: { key: "claudeAgent", className: "pv cl" },
  codex: { key: "codex", className: "pv cx" },
  opencode: { key: "opencode", className: "pv oc" },
};

function Mark({ provider }: { provider: Provider }) {
  const { key, className } = PROVIDER[provider];
  return <ProviderMark provider={key} className={className} />;
}

type IconName =
  | "search"
  | "plus"
  | "chev"
  | "panel"
  | "tasks"
  | "review"
  | "settings"
  | "up"
  | "left"
  | "right"
  | "fold";

const ICON_SHAPES: Record<IconName, ReactNode> = {
  search: (
    <>
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </>
  ),
  plus: <path d="M5 12h14M12 5v14" />,
  chev: <path d="m6 9 6 6 6-6" />,
  panel: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M9 3v18" />
    </>
  ),
  tasks: <path d="m3 17 2 2 4-4M3 7l2 2 4-4M13 6h8M13 12h8M13 18h8" />,
  review: (
    <>
      <circle cx="18" cy="18" r="3" />
      <circle cx="6" cy="6" r="3" />
      <path d="M13 6h3a2 2 0 0 1 2 2v7M6 9v12" />
    </>
  ),
  settings: (
    <>
      <path d="M20 7h-9M14 17H5" />
      <circle cx="17" cy="17" r="3" />
      <circle cx="7" cy="7" r="3" />
    </>
  ),
  up: <path d="m5 12 7-7 7 7M12 19V5" />,
  left: <path d="m15 18-6-6 6-6" />,
  right: <path d="m9 18 6-6-6-6" />,
  fold: <path d="m7 20 5-5 5 5M7 4l5 5 5-5" />,
};

type Size = "" | "sm" | "xs";

function Ic({ name, size = "" }: { name: IconName; size?: Size }) {
  return (
    <svg className={`i ${size}`.trimEnd()} viewBox="0 0 24 24" aria-hidden="true">
      {ICON_SHAPES[name]}
    </svg>
  );
}

// Status glyphs as in the app: spinner = working, shield = needs approval, circle-check = done.
function GSpin({ size }: { size: Size }) {
  return (
    <svg className={`i ${size} spin`} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M21 12a9 9 0 0 0-9-9" />
    </svg>
  );
}
function GNeed({ size }: { size: Size }) {
  return (
    <svg className={`i ${size} need`} viewBox="0 0 24 24" aria-hidden="true">
      {/* Shield */}
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
    </svg>
  );
}
function GDone({ size }: { size: Size }) {
  return (
    <svg className={`i ${size} okk`} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path className="ck" pathLength="1" d="m9 12 2 2 4-4" />
    </svg>
  );
}

/** Shows its children only in the beats listed in `beats`, e.g. "1 2". */
function V({
  beats,
  as: Tag = "span",
  className = "",
  children,
}: {
  beats: string;
  as?: "span" | "div";
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag className={`v ${className}`.trimEnd()} data-b={beats}>
      {children}
    </Tag>
  );
}

function ThreadRow({
  title,
  provider,
  branch,
  glyphs,
  highlightBeats,
}: {
  title: string;
  provider: Provider;
  branch: string;
  glyphs?: ReactNode;
  highlightBeats?: string;
}) {
  return (
    <div className="thr">
      {highlightBeats ? <span className="hl v" data-b={highlightBeats} /> : null}
      <b className="tr">{title}</b>
      <span className="gl stk">{glyphs}</span>
      <small>
        <Mark provider={provider} />
        <span className="tr">{branch}</span>
      </small>
    </div>
  );
}

function Status({ beats, glyph, word }: { beats: string; glyph: ReactNode; word: string }) {
  return (
    <V beats={beats}>
      {glyph}
      {word}
    </V>
  );
}

function AgentCard({
  className,
  provider,
  name,
  statuses,
  title,
  bodies,
}: {
  className: string;
  provider: Provider;
  name: string;
  statuses: ReactNode;
  title: string;
  bodies: ReactNode;
}) {
  return (
    <div className={`ag ${className}`}>
      <div className="ag-h">
        <Mark provider={provider} />
        <span>{name}</span>
        <span className="stk">{statuses}</span>
      </div>
      <div className="ag-t tr">{title}</div>
      <div className="ag-b stk">{bodies}</div>
    </div>
  );
}

function Step({ done = false, children }: { done?: boolean; children: ReactNode }) {
  return (
    <span className="step mono">
      {done ? <GDone size="xs" /> : null}
      <span className="tr">{children}</span>
    </span>
  );
}

function Star({ className, x, y }: { className: string; x: number; y: number }) {
  return (
    <svg
      className={`star ${className}`}
      style={{ left: x, top: y }}
      viewBox="190 50 132 164"
      aria-hidden="true"
    >
      <path d={STAR_PATH} />
    </svg>
  );
}

// The loop tether: out of the agent card, one teardrop loop like the logo's V, into the sidebar row.
function tether(rowY: number, cardY: number): string {
  const ym = Math.round((rowY + cardY) / 2);
  const x = 286;
  return (
    `M248 ${cardY} C268 ${cardY} 274 ${ym} ${x} ${ym} C${x + 14} ${ym} ${x + 14} ${ym - 16} ${x + 6} ${ym - 16} ` +
    `C${x - 2} ${ym - 16} ${x - 2} ${ym} ${x + 10} ${ym} C322 ${ym} 326 ${rowY} 344 ${rowY}`
  );
}

// [sidebar row middle, card middle, [beats, class] of the animated overlays]
// in scene coordinates: Claude Code, OpenCode, Codex.
const TETHERS: readonly {
  rowY: number;
  cardY: number;
  overlays: readonly (readonly [string, string])[];
}[] = [
  { rowY: 298, cardY: 224, overlays: [["1 2 3 4", "flow"]] },
  {
    rowY: 342,
    cardY: 320,
    overlays: [
      ["1 2", "flow"],
      ["3 4", "fin"],
    ],
  },
  {
    rowY: 174,
    cardY: 112,
    overlays: [
      ["1 3", "flow"],
      ["2", "wait"],
      ["4", "fin"],
    ],
  },
];

export function HeroScene() {
  return (
    <div className="hero-scene" id="hero-scene" data-beat="1">
      <Star className="l" x={284} y={16} />
      <Star className="s" x={316} y={44} />
      <Star className="m" x={32} y={404} />
      <Star className="s" x={296} y={432} />
      <Star className="s far" x={860} y={12} />
      <div className="app">
        <div className="sb">
          <div className="sb-head">
            <span className="lights">
              <i />
              <i />
              <i />
            </span>
            <svg className="mk" viewBox="0 0 512 512" aria-hidden="true">
              <path d={LOGO_PATH} />
              <path d={STAR_PATH} />
            </svg>
            <span className="ib">
              <Ic name="left" />
            </span>
            <span className="ib">
              <Ic name="right" />
            </span>
            <span className="ib">
              <Ic name="panel" />
            </span>
          </div>
          <div className="search">
            <Ic name="search" size="sm" />
            <span>Search</span>
            <kbd>⌘K</kbd>
          </div>
          <div className="view">
            <span>Projects</span>
            <Ic name="chev" size="xs" />
            <span className="ib push">
              <Ic name="plus" />
            </span>
            <span className="ib">
              <Ic name="fold" />
            </span>
          </div>
          <div className="proj">
            <span className="fav">W</span>
            <span className="tr">{N.p2}</span>
            <Ic name="chev" size="xs" />
          </div>
          <ThreadRow
            title={N.diff}
            provider="codex"
            branch={N.b4}
            glyphs={
              <>
                <V beats="1 3">
                  <GSpin size="xs" />
                </V>
                <V beats="2">
                  <GNeed size="xs" />
                </V>
              </>
            }
            highlightBeats="3 4"
          />
          <ThreadRow title={N.dark} provider="codex" branch={N.b5} />
          <div className="proj">
            <span className="fav">A</span>
            <span className="tr">{N.p1}</span>
            <Ic name="chev" size="xs" />
          </div>
          <ThreadRow
            title={N.rate}
            provider="claude"
            branch={N.b2}
            glyphs={
              <V beats="1 2 3 4">
                <GSpin size="xs" />
              </V>
            }
          />
          <ThreadRow
            title={N.auth}
            provider="opencode"
            branch={N.b3}
            glyphs={
              <>
                <V beats="1 2">
                  <GSpin size="xs" />
                </V>
                <V beats="3 4">
                  <GDone size="xs" />
                </V>
              </>
            }
          />
          <ThreadRow title={N.fix} provider="claude" branch={N.b1} highlightBeats="1 2" />
          <div className="sb-foot">
            <span className="ib">
              <Ic name="tasks" />
            </span>
            <span className="ib">
              <Ic name="review" />
            </span>
            <span className="ib">
              <Ic name="settings" />
            </span>
          </div>
        </div>
        <div className="main">
          <div className="top">
            <span className="stk">
              <V beats="1 2" className="tr">
                {N.fix}
              </V>
              <V beats="3 4" className="tr">
                {N.diff}
              </V>
            </span>
            <kbd className="v" data-b="2" data-shortcut="next-needs-you">
              ⌥⌘A
            </kbd>
          </div>
          <div className="msgs stk">
            <V as="div" beats="1 2">
              <span className="you">The socket stays dead after the laptop sleeps</span>
              <span>
                Found it. The retry timer stops on sleep and never starts again. It now restarts on
                resume, with a test for it.
              </span>
            </V>
            <V as="div" beats="3 4">
              <span className="you">The diff view freezes on big pull requests</span>
              <span className="stk">
                <V beats="3">Rows now render in chunks of 200. Building to check.</V>
                <V beats="4">Checks passed. Diff rows now render in chunks of 200.</V>
              </span>
            </V>
          </div>
          <div className="compose">
            <span>Ask for a change</span>
            <span className="ib">
              <Ic name="up" size="sm" />
            </span>
          </div>
        </div>
      </div>
      <svg
        className="teth"
        viewBox="0 0 900 460"
        preserveAspectRatio="xMinYMin slice"
        aria-hidden="true"
      >
        {TETHERS.map(({ rowY, cardY, overlays }) => {
          const d = tether(rowY, cardY);
          return (
            <Fragment key={rowY}>
              <path className="base" d={d} />
              {overlays.map(([beats, cls]) => (
                <path key={beats} className={`v ${cls}`} data-b={beats} d={d} />
              ))}
              <circle cx="344" cy={rowY} r="2.5" />
            </Fragment>
          );
        })}
      </svg>
      <AgentCard
        className="a1"
        provider="claude"
        name="Claude Code"
        statuses={<Status beats="1 2 3 4" glyph={<GSpin size="xs" />} word="Running" />}
        title={N.rate}
        bodies={
          <>
            <V as="div" beats="1 2">
              <Step>Editing src/middleware/rateLimit.ts</Step>
            </V>
            <V as="div" beats="3 4">
              <Step>Running bun run test</Step>
            </V>
          </>
        }
      />
      <AgentCard
        className="a2"
        provider="opencode"
        name="OpenCode"
        statuses={
          <>
            <Status beats="1 2" glyph={<GSpin size="xs" />} word="Running" />
            <Status beats="3 4" glyph={<GDone size="xs" />} word="Done" />
          </>
        }
        title={N.auth}
        bodies={
          <>
            <V as="div" beats="1 2">
              <Step>Updating auth.test.ts</Step>
            </V>
            <V as="div" beats="3 4">
              <Step done>12 tests pass</Step>
            </V>
          </>
        }
      />
      <AgentCard
        className="a3"
        provider="codex"
        name="Codex"
        statuses={
          <>
            <Status beats="1 3" glyph={<GSpin size="xs" />} word="Running" />
            <Status beats="2" glyph={<GNeed size="xs" />} word="Needs you" />
            <Status beats="4" glyph={<GDone size="xs" />} word="Done" />
          </>
        }
        title={N.diff}
        bodies={
          <>
            <V as="div" beats="1">
              <Step done>Read DiffView.tsx</Step>
              <Step>Profiling row render</Step>
            </V>
            <V as="div" beats="2" className="rise">
              <span className="mono cmd tr">{N.cmd}</span>
              <div className="ag-a">
                <span className="ok">Approve once</span>
                <span className="no">Decline</span>
              </div>
            </V>
            <V as="div" beats="3">
              <Step done>{`Approved ${N.cmd}`}</Step>
              <Step>Building</Step>
            </V>
            <V as="div" beats="4" className="rise">
              <span className="diff">
                <GDone size="xs" />
                <span>Changed 3 files</span>
                <span className="p">+48</span>
                <span className="m">−12</span>
              </span>
              <div className="ag-a">
                <span className="rv">Review</span>
                <span className="un">Undo</span>
              </div>
            </V>
          </>
        }
      />
    </div>
  );
}
