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
const markup = page + read("../components/rig.tsx") + read("../app/not-found.tsx");
// content.ts is plain TypeScript (no JSX), so Node reads it as it is.
const { NAV, PLATE, QUESTIONS, SHOTS, SITE, SOURCES } = await import("../components/content.ts");
const copy = page + JSON.stringify([PLATE, QUESTIONS, SITE, SOURCES]);

/** Width and height of a WebP file, whichever of its three forms it has. */
function webpSize(file) {
  const b = readFileSync(file);
  const kind = b.toString("latin1", 12, 16);
  if (kind === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  if (kind === "VP8L") return [(b.readUInt32LE(21) & 0x3fff) + 1, ((b.readUInt32LE(21) >> 14) & 0x3fff) + 1];
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}

test("every picture is there at twice its drawn size, is used, and has words for it", () => {
  for (const [name, [width, height]] of Object.entries(SHOTS)) {
    const file = path(`../public/app/${name}.webp`);
    assert.ok(existsSync(file), `${name}.webp is missing: run scripts/site-shots.sh`);
    assert.deepEqual(webpSize(file), [width * 2, height * 2], `${name}: SHOTS in content.ts and the file differ`);
    assert.match(markup, new RegExp(`(name|phone)="${name}"`), `${name} is on no part of the page`);
  }
  const files = readdirSync(path("../public/app")).map((f) => f.replace(/\.webp$/, ""));
  assert.deepEqual(files.sort(), Object.keys(SHOTS).sort(), "public/app holds a picture nothing shows");
  const shots = [...markup.matchAll(/<Shot\b[\s\S]*?\/>/g)].map((m) => m[0]);
  assert.ok(shots.length >= 7);
  for (const shot of shots) assert.match(shot, /alt="[^"]{30,}"/);
});

test("the page offers no download while there is no release of Winch (LR2-R3)", () => {
  assert.doesNotMatch(copy, /releases\/latest|Download for/);
  assert.match(page, /there is no download yet/);
  assert.match(QUESTIONS[0].a, /^Not yet\./);
});

test("the agents on the page are the ones the core reads", () => {
  const registry = read("../../core/internal/cliregistry/registry.go");
  for (const { agent, mark } of SOURCES) {
    assert.ok(registry.includes(`"${agent}"`), `${agent} is not in cliregistry`);
    assert.ok(existsSync(path(`../public${mark}`)), `${mark} is missing`);
  }
});

test("the header links lead to sections of the page", () => {
  for (const { href } of NAV) assert.ok(page.includes(`id="${href.slice(1)}"`), `${href} leads nowhere`);
});

test("the licence on the page is the repository's", () => {
  assert.match(read("../../LICENSE"), /GNU GENERAL PUBLIC LICENSE\s+Version 3/);
  assert.match(PLATE.find(([name]) => name === "Licence")[1], /GPL-3\.0/);
});

test("nothing on the page collects anything or loads from another host", () => {
  assert.doesNotMatch(markup, /<(form|input|iframe|script)\b/);
  assert.doesNotMatch(css + markup, /(src|url)\(?["'=(]+https?:/);
});

test("the browser chrome takes the hero's colour", () => {
  assert.equal(layout.match(/themeColor: "(#[0-9a-f]{6})"/)?.[1], css.match(/--yellow: (#[0-9a-f]{6});/)?.[1]);
});

test("motion is opt-in, so reduced motion shows the finished page", () => {
  const outside = css.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}/, "");
  assert.doesNotMatch(outside, /animation:/);
  assert.doesNotMatch(css, /infinite/);
});

test("og.jpg is 1200 x 630", () => {
  const b = readFileSync(path("../public/og.jpg"));
  let i = 2;
  while (!(b[i] === 0xff && b[i + 1] >= 0xc0 && b[i + 1] <= 0xc2)) i += 2 + b.readUInt16BE(i + 2);
  assert.deepEqual([b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)], [1200, 630]);
});
