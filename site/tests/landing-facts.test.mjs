// The landing page against its spec and the repository's own facts. No network, no build: it reads the sources.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const path = (rel) => fileURLToPath(new URL(rel, import.meta.url));
const read = (rel) => readFileSync(path(rel), "utf8");
const css = read("../app/globals.css");
const layout = read("../app/layout.tsx");
const page = read("../app/page.tsx");
const markup = page + ["shot", "tour", "theme", "icon", "spacevibe-logo"].map((name) => read(`../components/${name}.tsx`)).join("") + read("../app/not-found.tsx");
// content.ts is plain TypeScript (no JSX), so Node reads it as it is.
const { AGENTS, NAV, PAGES, QUESTIONS, ROWS, SIZES, SOURCES, TOUR } = await import("../components/content.ts");
const copy = page + read("../components/content.ts");

/** Width and height of a WebP file, whichever of its three forms it has. */
function webpSize(file) {
  const b = readFileSync(file);
  const kind = b.toString("latin1", 12, 16);
  if (kind === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  if (kind === "VP8L") return [(b.readUInt32LE(21) & 0x3fff) + 1, ((b.readUInt32LE(21) >> 14) & 0x3fff) + 1];
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}

test("every picture is there at twice its drawn size, is used, and has words for it", () => {
  const used = ["add", ...TOUR.flatMap(({ key, phone = key }) => [`window-${key}`, `phone-${phone}`]), ...ROWS.flatMap(({ key }) => [`row-${key}`, `phone-${key}`])];
  const files = readdirSync(path("../public/app")).map((f) => f.replace(/\.webp$/, ""));
  assert.deepEqual(files.sort(), [...new Set(used)].sort(), "public/app and the page differ: run scripts/site-shots.sh");
  for (const name of files) {
    const [width, height] = SIZES[name.split("-")[0]];
    assert.deepEqual(webpSize(path(`../public/app/${name}.webp`)), [width * 2, height * 2], `${name}: SIZES in content.ts and the file differ`);
  }
  for (const { alt } of [...TOUR, ...ROWS]) assert.ok(alt.length >= 30);
  assert.match(page, /src="\/app\/add\.webp"[^>]*alt="[^"]{30,}"/);
});

test("the page lists the pages of the app's sidebar, by their names", () => {
  const source = read("../../app/src/renderer/src/pages.ts");
  const app = [...source.matchAll(/key: '(\w+)', label: '([^']+)'/g)].map(([, key, label]) => `${key} ${label}`);
  assert.deepEqual(PAGES.map(({ key, name }) => `${key} ${name}`).sort(), app.sort());
});

test("the page offers no download while there is no release of SpaceVibe (LR2-R3)", () => {
  assert.doesNotMatch(copy, /releases\/latest|Download (for|SpaceVibe)/);
  assert.match(page, /there is no download yet/);
  assert.match(QUESTIONS[0].items[0][1], /^Not yet\./);
});

test("the agents on the page are the ones the core reads", () => {
  const registry = read("../../core/internal/cliregistry/registry.go");
  assert.deepEqual(SOURCES.map(({ agent }) => agent), AGENTS.map(({ name }) => name));
  assert.deepEqual(AGENTS.map(({ name }) => name), [...registry.matchAll(/\{ID: \w+, Name: "([^"]+)"/g)].map((m) => m[1]));
  for (const { mark } of AGENTS) {
    assert.ok(existsSync(path(`../public${mark}`)), `${mark} is missing`);
  }
});

test("the header links lead to sections of the page", () => {
  for (const { href } of NAV) assert.ok(page.includes(`id="${href.slice(1)}"`), `${href} leads nowhere`);
});

test("the licence on the page is the repository's", () => {
  assert.match(read("../../LICENSE"), /GNU GENERAL PUBLIC LICENSE\s+Version 3/);
  assert.match(page, /<dt>Licence<\/dt><dd><a href=\{LICENSE_URL\}>GPL-3\.0</);
});

test("nothing on the page collects anything or loads from another host", () => {
  assert.doesNotMatch(markup, /<(form|iframe|script|textarea)\b|<input(?! type="radio" name="theme")/);
  assert.doesNotMatch(css + markup, /(src|url)\(?["'=(]+https?:/);
});

test("the browser chrome takes the page's colour in both themes", () => {
  const ground = css.match(/--ground: light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\);/);
  assert.deepEqual([...layout.matchAll(/color: "(#[0-9a-f]{6})"/g)].map((m) => m[1]), [ground[1], ground[2]]);
});

test("motion is opt-in, so reduced motion shows the finished page", () => {
  const outside = css.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}/, "");
  assert.doesNotMatch(outside, /animation:|transition:|scroll-behavior:/);
  assert.doesNotMatch(css, /infinite/);
});

test("the icons the page names are there", () => {
  for (const [, file] of layout.matchAll(/(?:url|apple): "\/([\w-]+\.(?:svg|png))"/g)) assert.ok(existsSync(path(`../public/${file}`)), `${file} is missing`);
  assert.match(layout, /favicon\.svg[\s\S]*apple-touch-icon\.png/);
});

test("og.jpg is 1200 x 630", () => {
  const b = readFileSync(path("../public/og.jpg"));
  let i = 2;
  while (!(b[i] === 0xff && b[i + 1] >= 0xc0 && b[i + 1] <= 0xc2)) i += 2 + b.readUInt16BE(i + 2);
  assert.deepEqual([b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)], [1200, 630]);
});
