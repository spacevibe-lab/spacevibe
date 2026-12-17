// Hero scene: three agent cards tethered to their sidebar rows in an app window,
// cycling through four beats (running, Codex needs you, approved, done).
// Every string is fixed sample data; nothing here reads the visitor's data.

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

const LOGO =
  '<path d="M227.8 352Q234.8 360.2 239.8 366.6Q243.1 370.6 246 374.4Q222 407.4 222 422Q222 433.9 230.8 440.7Q240.4 448 256 448Q271.6 448 281.2 440.7Q290 433.9 290 422Q290 403.7 252.3 356.6Q228.1 326.2 161.6 254.8Q101.2 189.9 75.3 159Q71.6 154.6 72.1 148.8Q72.6 143 77 139.3Q81.4 135.6 87.2 136.1Q93 136.6 96.7 141Q122.2 171.3 182.1 235.7Q249.3 307.9 274.2 339.1Q294.5 364.5 305 383Q318 405.9 318 422Q318 447.6 298.3 462.8Q281.2 476 256 476Q230.8 476 213.7 462.8Q194 447.6 194 422Q194 405.9 207 383Q214.7 369.4 227.8 352ZM436.7 159Q410.8 189.9 350.4 254.8Q309.7 298.5 284.9 326.8Q277.4 317.6 266.6 305.2Q291.3 277.2 329.9 235.7Q389.8 171.3 415.3 141Q419 136.6 424.8 136.1Q430.6 135.6 435 139.3Q439.4 143 439.9 148.8Q440.4 154.6 436.7 159Z"/>';
const STAR =
  '<path d="M256 50C261.9 102.5 279.8 124.6 322 132C279.8 139.4 261.9 161.5 256 214C250.1 161.5 232.2 139.4 190 132C232.2 124.6 250.1 102.5 256 50Z"/>';

const PROV = {
  claude:
    '<svg class="pv cl" viewBox="0 0 256 257" aria-hidden="true"><path d="m50.23 170.32 50.36-28.26.843-2.46-.843-1.36h-2.46l-8.43-.518-28.77-.778-24.95-1.04-24.18-1.3-6.09-1.3L0 125.8l.583-3.76 5.12-3.43 7.32.648 16.2 1.1 24.3 1.69 17.63 1.04 26.12 2.72h4.15l.583-1.69-1.43-1.04-1.1-1.04-25.15-17.05-27.22-18.02-14.26-10.37-7.71-5.25-3.89-4.92-1.69-10.76 7-7.71 9.4.649 2.4.648 9.53 7.32 20.35 15.75L94.82 91.9l3.89 3.24 1.55-1.1.195-.777-1.75-2.92-14.45-26.12-15.43-26.57-6.87-11.02-1.81-6.61c-.648-2.72-1.1-4.99-1.1-7.78l7.97-10.82L71.42 0 82.05 1.43l4.47 3.89 6.61 15.1 10.69 23.79 16.59 32.34 4.86 9.59 2.59 8.88.973 2.72h1.69v-1.56l1.36-18.21 2.53-22.36 2.46-28.78.843-8.1 4.02-9.72 7.97-5.25 6.22 2.98 5.12 7.32-.713 4.73-3.05 19.77-5.96 30.98-3.89 20.74h2.27l2.59-2.59 10.5-13.93 17.63-22.04 7.78-8.75 9.07-9.66 5.83-4.6h11.02l8.1 12.05-3.63 12.44-11.34 14.39-9.4 12.18-13.48 18.15-8.43 14.52.778 1.17 2.01-.194 30.46-6.48 16.46-2.98 19.64-3.37 8.88 4.15.971 4.21-3.5 8.62-21 5.18-24.63 4.93-36.68 8.69-.454.32.519.65 16.53 1.55 7.07.389h17.3l32.21 2.4 8.43 5.57 5.05 6.8-.843 5.18-12.96 6.61-17.5-4.15-40.83-9.72-14-3.5h-1.94v1.17l11.67 11.41 21.39 19.31 26.77 24.89 1.36 6.16-3.43 4.86-3.63-.518-23.53-17.69-9.07-7.97-20.55-17.3h-1.36v1.81l4.73 6.93 25.02 37.59 1.3 11.54-1.81 3.76-6.48 2.27-7.13-1.3-14.65-20.54-15.1-23.14-12.19-20.74-1.49.84-7.19 77.45-3.37 3.95-7.78 2.98-6.48-4.92-3.44-7.97 3.44-15.75 4.15-20.54 3.37-16.33 3.05-20.29 1.81-6.74-.13-.454-1.49.19-15.29 21-23.27 31.43-18.41 19.7-4.41 1.75-7.65-3.95.713-7.06 4.28-6.29 25.47-32.41 15.36-20.09 9.92-11.6-.065-1.69h-.583L44.07 198.12l-12.05 1.55-5.18-4.86.65-7.97 2.46-2.59 20.35-14-.64.06Z"/></svg>',
  codex:
    '<svg class="pv cx" viewBox="0 0 24 24" aria-hidden="true"><path d="M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z"/></svg>',
  opencode:
    '<svg class="pv oc" viewBox="0 0 24 24" aria-hidden="true"><path opacity="0.4" d="M16 10.0002V18.0002H8V10.0002H16Z"/><path fill-rule="evenodd" clip-rule="evenodd" d="M20 22H4V2H20V22ZM16 6H8V18H16V6Z"/></svg>',
};

const ICON = {
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  panel: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/>',
  tasks: '<path d="m3 17 2 2 4-4M3 7l2 2 4-4M13 6h8M13 12h8M13 18h8"/>',
  review:
    '<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M13 6h3a2 2 0 0 1 2 2v7M6 9v12"/>',
  settings:
    '<path d="M20 7h-9M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
  up: '<path d="m5 12 7-7 7 7M12 19V5"/>',
  shield:
    '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  fold: '<path d="m7 20 5-5 5 5M7 4l5 5 5-5"/>',
};

const ic = (name, size = "") =>
  `<svg class="i ${size}" viewBox="0 0 24 24" aria-hidden="true">${ICON[name]}</svg>`;
// Status glyphs as in the app: spinner = working, shield = needs approval, circle-check = done.
const gSpin = (size) =>
  `<svg class="i ${size} spin" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M21 12a9 9 0 0 0-9-9"/></svg>`;
const gNeed = (size) =>
  `<svg class="i ${size} need" viewBox="0 0 24 24" aria-hidden="true">${ICON.shield}</svg>`;
const gDone = (size) =>
  `<svg class="i ${size} okk" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path class="ck" pathLength="1" d="m9 12 2 2 4-4"/></svg>`;
// A .v element shows only in the beats listed in data-b.
const v = (beats, html, tag = "span", cls = "") =>
  `<${tag} class="v ${cls}" data-b="${beats}">${html}</${tag}>`;
const row = (title, prov, branch, glyphs, open) =>
  `<div class="thr">${open ? `<span class="hl v" data-b="${open}"></span>` : ""}` +
  `<b class="tr">${title}</b><span class="gl stk">${glyphs}</span><small>${PROV[prov]}<span class="tr">${branch}</span></small></div>`;
const status = (beats, glyph, word) => v(beats, `${glyph}${word}`);
const agent = (cls, prov, name, statuses, title, bodies) =>
  `<div class="ag ${cls}"><div class="ag-h">${PROV[prov]}<span>${name}</span>` +
  `<span class="stk">${statuses}</span></div><div class="ag-t tr">${title}</div><div class="ag-b stk">${bodies}</div></div>`;
const step = (done, text) =>
  `<span class="step mono">${done ? gDone("xs") : ""}<span class="tr">${text}</span></span>`;

// The loop tether: out of the agent card, one teardrop loop like the logo's V, into the sidebar row.
const tether = (rowY, cardY) => {
  const ym = Math.round((rowY + cardY) / 2);
  const x = 286;
  return (
    `M248 ${cardY} C268 ${cardY} 274 ${ym} ${x} ${ym} C${x + 14} ${ym} ${x + 14} ${ym - 16} ${x + 6} ${ym - 16} ` +
    `C${x - 2} ${ym - 16} ${x - 2} ${ym} ${x + 10} ${ym} C322 ${ym} 326 ${rowY} 344 ${rowY}`
  );
};
// [sidebar row middle, card middle] in scene coordinates: Claude Code, OpenCode, Codex.
const ROWS = [
  [298, 224],
  [342, 320],
  [174, 112],
];
const BEAT_MS = [2600, 3400, 2400, 3600];

function sceneHtml(shortcut) {
  const teth = ROWS.map(([rowY, cardY], i) => {
    const d = tether(rowY, cardY);
    const over = [
      [["1 2 3 4", "flow"]],
      [
        ["1 2", "flow"],
        ["3 4", "fin"],
      ],
      [
        ["1 3", "flow"],
        ["2", "wait"],
        ["4", "fin"],
      ],
    ][i]
      .map(([beats, cls]) => `<path class="v ${cls}" data-b="${beats}" d="${d}"/>`)
      .join("");
    return `<path class="base" d="${d}"/>${over}<circle cx="344" cy="${rowY}" r="2.5"/>`;
  }).join("");
  const star = (cls, x, y) =>
    `<svg class="star ${cls}" style="left:${x}px;top:${y}px" viewBox="190 50 132 164" aria-hidden="true">${STAR}</svg>`;
  return `${star("l", 284, 16)}${star("s", 316, 44)}${star("m", 32, 404)}${star("s", 296, 432)}${star("s far", 860, 12)}
    <div class="app">
      <div class="sb">
        <div class="sb-head"><span class="lights"><i></i><i></i><i></i></span><svg class="mk" viewBox="0 0 512 512" aria-hidden="true">${LOGO}${STAR}</svg><span class="ib">${ic("left")}</span><span class="ib">${ic("right")}</span><span class="ib">${ic("panel")}</span></div>
        <div class="search">${ic("search", "sm")}<span>Search</span><kbd>⌘K</kbd></div>
        <div class="view"><span>Projects</span>${ic("chev", "xs")}<span class="ib push">${ic("plus")}</span><span class="ib">${ic("fold")}</span></div>
        <div class="proj"><span class="fav">W</span><span class="tr">${N.p2}</span>${ic("chev", "xs")}</div>
        ${row(N.diff, "codex", N.b4, v("1 3", gSpin("xs")) + v("2", gNeed("xs")), "3 4")}
        ${row(N.dark, "codex", N.b5, "")}
        <div class="proj"><span class="fav">A</span><span class="tr">${N.p1}</span>${ic("chev", "xs")}</div>
        ${row(N.rate, "claude", N.b2, v("1 2 3 4", gSpin("xs")))}
        ${row(N.auth, "opencode", N.b3, v("1 2", gSpin("xs")) + v("3 4", gDone("xs")))}
        ${row(N.fix, "claude", N.b1, "", "1 2")}
        <div class="sb-foot"><span class="ib">${ic("tasks")}</span><span class="ib">${ic("review")}</span><span class="ib">${ic("settings")}</span></div>
      </div>
      <div class="main">
        <div class="top"><span class="stk">${v("1 2", N.fix, "span", "tr")}${v("3 4", N.diff, "span", "tr")}</span>${v("2", shortcut, "kbd")}</div>
        <div class="msgs stk">${v("1 2", `<span class="you">The socket stays dead after the laptop sleeps</span><span>Found it. The retry timer stops on sleep and never starts again. It now restarts on resume, with a test for it.</span>`, "div")}${v("3 4", `<span class="you">The diff view freezes on big pull requests</span><span class="stk">${v("3", "Rows now render in chunks of 200. Building to check.")}${v("4", "Checks passed. Diff rows now render in chunks of 200.")}</span>`, "div")}</div>
        <div class="compose"><span>Ask for a change</span><span class="ib">${ic("up", "sm")}</span></div>
      </div>
    </div>
    <svg class="teth" viewBox="0 0 900 460" preserveAspectRatio="xMinYMin slice" aria-hidden="true">${teth}</svg>
    ${agent("a1", "claude", "Claude Code", status("1 2 3 4", gSpin("xs"), "Running"), N.rate, v("1 2", step(false, "Editing src/middleware/rateLimit.ts"), "div") + v("3 4", step(false, "Running bun run test"), "div"))}
    ${agent("a2", "opencode", "OpenCode", status("1 2", gSpin("xs"), "Running") + status("3 4", gDone("xs"), "Done"), N.auth, v("1 2", step(false, "Updating auth.test.ts"), "div") + v("3 4", step(true, "12 tests pass"), "div"))}
    ${agent(
      "a3",
      "codex",
      "Codex",
      status("1 3", gSpin("xs"), "Running") +
        status("2", gNeed("xs"), "Needs you") +
        status("4", gDone("xs"), "Done"),
      N.diff,
      v("1", step(true, "Read DiffView.tsx") + step(false, "Profiling row render"), "div") +
        v(
          "2",
          `<span class="mono cmd tr">${N.cmd}</span><div class="ag-a"><span class="ok">Approve once</span><span class="no">Decline</span></div>`,
          "div",
          "rise",
        ) +
        v("3", step(true, `Approved ${N.cmd}`) + step(false, "Building"), "div") +
        v(
          "4",
          `<span class="diff">${gDone("xs")}<span>Changed 3 files</span><span class="p">+48</span><span class="m">−12</span></span><div class="ag-a"><span class="rv">Review</span><span class="un">Undo</span></div>`,
          "div",
          "rise",
        ),
    )}`;
}

// A fading copy of the logo's loop line.
const trail = (x, y, delay) =>
  `<svg class="trail" viewBox="0 0 120 64" style="left:${x}%;top:${y}%"><path pathLength="1" style="animation-delay:${delay}s" d="M2 52 C30 52 44 30 58 30 C72 30 72 14 64 14 C56 14 56 30 68 30 C84 30 96 12 118 8"/></svg>`;

// Seeded so every visit draws the same sky.
function skyHtml() {
  let seed = 7;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const layer = (cls, n) => {
    const pts = Array.from({ length: n }, () => [rnd() * 50, rnd() * 96]);
    const stars = [0, 50]
      .map((off) =>
        pts
          .map(
            ([x, y]) =>
              `<svg viewBox="190 50 132 164" style="left:${(off + x).toFixed(2)}%;top:${y.toFixed(1)}%">${STAR}</svg>`,
          )
          .join(""),
      )
      .join("");
    return `<div class="layer ${cls}">${stars}</div>`;
  };
  return `${layer("far", 26)}${layer("mid", 12)}${layer("near", 6)}${trail(66, 6, 0)}${trail(82, 22, 5)}${trail(58, 30, 10)}`;
}

/**
 * Draws the hero scene and sky, then cycles the beats while the hero is on
 * screen. Under reduced motion it holds beat 2, the "needs you" moment.
 */
export function startHero({ shortcut }) {
  const hero = document.querySelector(".hero");
  const scene = document.getElementById("hero-scene");
  const sky = document.getElementById("hero-sky");
  if (!hero || !scene) return;
  scene.innerHTML = sceneHtml(shortcut);
  if (sky) sky.innerHTML = skyHtml();

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let beat = 0;
  let timer = 0;
  let visible = true;
  const stop = () => {
    window.clearTimeout(timer);
    timer = 0;
  };
  const tick = () => {
    scene.dataset.beat = String(beat + 1);
    timer = window.setTimeout(() => {
      beat = (beat + 1) % 4;
      tick();
    }, BEAT_MS[beat]);
  };
  const sync = () => {
    stop();
    hero.toggleAttribute("data-paused", !visible);
    if (reduced.matches) {
      scene.dataset.beat = "2";
      return;
    }
    if (visible) tick();
    else scene.dataset.beat ||= "1";
  };
  reduced.addEventListener("change", sync);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(hero);
  sync();
}
