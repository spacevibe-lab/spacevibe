// Screenshots a mock-shell mock in chosen states and, with --measure, prints the numbers a
// review checks: every button's size and edges, clipped or scrolling boxes, and the right edge
// of the last child in each row matched by --rows.
// Usage: node shot-mock.mjs --file mock/index.html --out shots "theme=dark" "size=compact&state=fix"
//        [--measure] [--rows ".arow"]
// Each positional argument is a query string of axis values; an empty one shoots the defaults.
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { loadPlaywright, need } from "./lib.mjs";

const argv = process.argv.slice(2);
const flags = {};
const states = [];
for (let i = 0; i < argv.length; i += 1) {
  const arg = argv[i];
  if (arg === "--measure") flags.measure = true;
  else if (arg.startsWith("--")) {
    flags[arg.slice(2)] = argv[i + 1];
    i += 1;
  } else states.push(arg);
}
const file = pathToFileURL(resolve(need(flags, "file", "mock HTML"))).href;
const outDir = need(flags, "out", "directory for PNGs");
mkdirSync(outDir, { recursive: true });
if (states.length === 0) states.push("");

const { chromium } = await loadPlaywright();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
for (const query of states) {
  await page.goto(`${file}?capture=1&fit=0&${query}`);
  await page.waitForSelector("html[data-ready]");
  await page.evaluate(() => document.fonts.ready);
  // Mocks may embed real Before screenshots or pasted account rows: mask emails before saving.
  await page.evaluate(() => {
    const email = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const v = n.nodeValue.replace(email, "•••@•••");
      if (v !== n.nodeValue) n.nodeValue = v;
    }
  });
  const name = query.replace(/[&=]/g, "_") || "default";
  const stage = page.locator("#stage");
  await stage.screenshot({ path: `${outDir}/${name}.png` });
  if (!flags.measure) {
    console.log(`${name}.png`);
    continue;
  }
  const report = await page.evaluate((rowSelector) => {
    // Defined inside evaluate: it runs in the page, so it cannot be hoisted.
    // oxlint-disable-next-line unicorn/consistent-function-scoping
    const box = (el) => {
      const r = el.getBoundingClientRect();
      return `${Math.round(r.width)}x${Math.round(r.height)} x=${Math.round(r.left)}..${Math.round(r.right)}`;
    };
    const root = document.getElementById("stage");
    const buttons = [...root.querySelectorAll("button, a")]
      .filter((el) => el.getBoundingClientRect().width > 0)
      .map(
        (el) =>
          `${el.textContent.trim() || el.getAttribute("aria-label") || "?"} ${box(el)}${el.disabled ? " disabled" : ""}`,
      );
    const overflow = [...root.querySelectorAll("*")]
      .filter((el) => {
        const style = getComputedStyle(el);
        const overY = el.scrollHeight > el.clientHeight + 1 && style.overflowY !== "visible";
        const overX = el.scrollWidth > el.clientWidth + 1 && style.overflowX !== "visible";
        return overX || overY;
      })
      .map((el) => {
        const tag = `${el.tagName.toLowerCase()}.${[...el.classList].join(".")}`;
        const style = getComputedStyle(el);
        // A scrolling axis is fine for a list; a clipped one hides content, unless it is a deliberate ellipsis.
        const axis = (name, over, mode) =>
          over
            ? ` ${name}:${/(auto|scroll)/.test(mode) ? "scrolls" : style.textOverflow === "ellipsis" ? "ellipsis" : "CLIPS"}`
            : "";
        return `${tag} content ${el.scrollWidth}x${el.scrollHeight} in ${el.clientWidth}x${el.clientHeight}${axis("x", el.scrollWidth > el.clientWidth + 1, style.overflowX)}${axis("y", el.scrollHeight > el.clientHeight + 1, style.overflowY)}`;
      });
    const rows = rowSelector
      ? [...root.querySelectorAll(rowSelector)].map((row) => {
          const last = row.lastElementChild?.lastElementChild ?? row.lastElementChild;
          const right = last ? Math.round(last.getBoundingClientRect().right) : "-";
          return `${Math.round(row.getBoundingClientRect().height)}px/right=${right}`;
        })
      : [];
    return { buttons, overflow, rows };
  }, flags.rows ?? null);
  console.log(`\n${name}`);
  console.log(`  buttons: ${report.buttons.join(" | ")}`);
  if (report.rows.length > 0) console.log(`  rows: ${report.rows.join(" ")}`);
  console.log(`  overflow: ${report.overflow.length > 0 ? report.overflow.join(" | ") : "none"}`);
}
await browser.close();
