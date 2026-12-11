// Captures "Before" screenshots of a real surface across themes and window sizes, with
// toasts hidden and personal paths redacted. The surface-specific clicks live in a small
// steps file the mock owns.
// Usage: node capture.mjs --url http://localhost:5911 --steps ./before-steps.mjs --out ./before
//        [--themes dark,light] [--sizes compact,regular,wide] [--redact /tmp/demo,/private/tmp/demo]
//        [--scale 2]
// Steps file: `export default async ({ page, shot, click }) => { await shot("first"); await click(/^Next/); … }`
//   shot(name, waitMs = 2000) writes <out>/<name>-<theme>-<size>.png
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
    // Home directories always become "~"; extra prefixes (a demo HOME) too.
    const redact = () =>
      page.evaluate((prefixes) => {
        const fix = (v) => {
          let s = v;
          for (const p of prefixes) s = s.replaceAll(p, "~");
          return s.replace(/\/Users\/[^/\s]+/g, "~").replace(/\/home\/[^/\s]+/g, "~");
        };
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          const v = fix(n.nodeValue);
          if (v !== n.nodeValue) n.nodeValue = v;
        }
        for (const el of document.querySelectorAll("input[placeholder],textarea[placeholder]"))
          el.placeholder = fix(el.placeholder);
      }, redactPrefixes);
    const shot = async (name, wait = 2000) => {
      await page.waitForTimeout(wait);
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
