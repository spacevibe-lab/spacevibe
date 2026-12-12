// Captures "Before" screenshots of a real surface across themes and window sizes, with
// toasts hidden, personal paths redacted and email addresses masked before each image is saved. The surface-specific clicks live in a small
// steps file the mock owns.
// Usage: node capture.mjs --url http://localhost:5911 --steps ./before-steps.mjs --out ./before
//        [--themes dark,light] [--sizes compact,regular,wide] [--redact /tmp/demo,/private/tmp/demo]
//        [--scale 2]
// Steps file: `export default async ({ page, shot, click }) => { await shot("first"); await click(/^Next/); … }`
//   shot(name, waitMs = 2000, { hover: true }) writes <out>/<name>-<theme>-<size>.png; `hover` keeps the pointer
//   where the step left it (a tooltip shot), otherwise it is parked in the corner first
//   click(regex) clicks the last button whose accessible name matches
//   An optional `export const ready = "Text"` waits for that text before the first step.
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { SIZES, loadPlaywright, need, parseArgs, waitForApp } from "./lib.mjs";

const args = parseArgs();
const url = need(args, "url", "web URL of a running instance");
const stepsFile = resolve(need(args, "steps", "steps module"));
const outDir = resolve(need(args, "out", "output directory"));
const themes = (typeof args.themes === "string" ? args.themes : "dark,light").split(",");
const sizes = (typeof args.sizes === "string" ? args.sizes : Object.keys(SIZES).join(",")).split(
  ",",
);
const redactPrefixes =
  typeof args.redact === "string" ? args.redact.split(",").filter(Boolean) : [];
const scale = Number(args.scale ?? 2);
for (const size of sizes)
  if (!SIZES[size]) throw new Error(`unknown size ${size}; use ${Object.keys(SIZES).join(", ")}`);

const steps = await import(pathToFileURL(stepsFile).href);
mkdirSync(outDir, { recursive: true });
const { chromium } = await loadPlaywright();
const browser = await chromium.launch();
let count = 0;
for (const theme of themes) {
  for (const size of sizes) {
    const [width, height] = SIZES[size];
    const ctx = await browser.newContext({
      viewport: { width, height },
      colorScheme: theme,
      deviceScaleFactor: scale,
    });
    const page = await ctx.newPage();
    await page.goto(url);
    await page.addStyleTag({
      content:
        "[data-slot=toast-viewport],[data-slot=toast-portal],[data-slot=toast-popup]{display:none!important}",
    });
    await waitForApp(page);
    if (steps.ready) await page.getByText(steps.ready).first().waitFor({ timeout: 60_000 });
    // Home directories always become "~"; extra prefixes (a demo HOME) too. Email addresses
    // (signed-in accounts) become "•••@•••" in text, field values and labelling attributes.
    const redact = () =>
      page.evaluate((prefixes) => {
        const email = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
        const fix = (v) => {
          let s = v;
          for (const p of prefixes) s = s.replaceAll(p, "~");
          return s
            .replace(/\/Users\/[^/\s]+/g, "~")
            .replace(/\/home\/[^/\s]+/g, "~")
            .replace(email, "•••@•••");
        };
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          const v = fix(n.nodeValue);
          if (v !== n.nodeValue) n.nodeValue = v;
        }
        for (const el of document.querySelectorAll("input,textarea")) el.value = fix(el.value);
        for (const attr of ["placeholder", "title", "aria-label", "alt"])
          for (const el of document.querySelectorAll(`[${attr}]`))
            el.setAttribute(attr, fix(el.getAttribute(attr) ?? ""));
      }, redactPrefixes);
    const shot = async (name, wait = 2000, { hover = false } = {}) => {
      // The last click leaves the pointer over whatever lands there next; a hovered button would be
      // captured as its hover look. Park the pointer in the corner and let hover transitions end,
      // unless the shot is of a hover state.
      if (!hover) await page.mouse.move(0, 0);
      await page.waitForTimeout(Math.max(wait, 300));
      await redact();
      await page.screenshot({ path: `${outDir}/${name}-${theme}-${size}.png` });
      count += 1;
    };
    const click = async (re) => page.getByRole("button", { name: re }).last().click();
    await steps.default({ page, shot, click, theme, size });
    await ctx.close();
    console.log(`done ${theme} ${size}`);
  }
}
await browser.close();
console.log(`${count} screenshots → ${outDir}`);
