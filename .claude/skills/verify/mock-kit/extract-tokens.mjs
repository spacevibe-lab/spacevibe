// Reads the design tokens the running app actually computes (dark and light) and writes
// them as a CSS block a mock can paste or link. Values come from the live theme, so the
// accent, derived tones and Settings-driven sizes match the app, not a hand copy.
// Usage: node extract-tokens.mjs --url http://localhost:5911 --out tokens.generated.css
//        [--selector '#stage'] [--keep '<regex of custom property names>']
import { writeFileSync } from "node:fs";
import { loadPlaywright, need, parseArgs, waitForApp } from "./lib.mjs";

const DEFAULT_KEEP =
  "^--(background|foreground|card|card-foreground|popover|primary|primary-hover|primary-foreground|primary-tint|primary-tint-hover|primary-tint-foreground|secondary|secondary-foreground|muted|muted-foreground|accent|accent-foreground|border|input|ring|success|warning|destructive|info|status-[a-z]+|radius[a-z-]*|control-height[a-z-]*|icon-size-[a-z]+|shadow-(elevated|dialog)|focus-ring-soft|font-ui-family|font-mono-family|font-display-family|app-font-size-ui[a-z0-9-]*|app-sidebar-surface|scroll-edge-fade-size|color-text-[a-z-]+|color-background-[a-z-]+|color-border[a-z-]*|color-icon-[a-z-]+|color-decoration-[a-z-]+)$";

const args = parseArgs();
const url = need(args, "url", "web URL of a running instance");
const outFile = need(args, "out", "CSS file to write");
const selector = typeof args.selector === "string" ? args.selector : "#stage";
const keep = typeof args.keep === "string" ? args.keep : DEFAULT_KEEP;

const { chromium } = await loadPlaywright();
const browser = await chromium.launch();
const out = {};
for (const scheme of ["dark", "light"]) {
  const page = await browser.newPage({
    viewport: { width: 1000, height: 640 },
    colorScheme: scheme,
  });
  await page.goto(url);
  await waitForApp(page);
  // The theme lands after settings load; wait until the root carries the scheme asked for.
  await page.waitForFunction(
    (dark) => document.documentElement.classList.contains("dark") === dark,
    scheme === "dark",
    { timeout: 30_000 },
  );
  await page.waitForTimeout(1500);
  out[scheme] = await page.evaluate((source) => {
    const re = new RegExp(source);
    const names = new Set();
    const walk = (rules) => {
      for (const rule of rules) {
        if (rule.style) for (const name of rule.style) if (name.startsWith("--")) names.add(name);
        if (rule.cssRules) walk(rule.cssRules);
      }
    };
    for (const sheet of document.styleSheets) {
      try {
        walk(sheet.cssRules);
      } catch {
        // Cross-origin sheets cannot be read; they hold no app tokens.
      }
    }
    for (const name of document.documentElement.style) if (name.startsWith("--")) names.add(name);
    const computed = getComputedStyle(document.documentElement);
    const tokens = {};
    for (const name of [...names].filter((n) => re.test(n)).toSorted()) {
      const value = computed.getPropertyValue(name).trim();
      if (value) tokens[name] = value;
    }
    tokens["--is-dark"] = document.documentElement.classList.contains("dark") ? "1" : "0";
    return tokens;
  }, keep);
  await page.close();
}
await browser.close();

const block = (sel, tokens) =>
  `${sel}{\n${Object.entries(tokens)
    .map(([k, v]) => `  ${k}:${v};`)
    .join("\n")}\n}`;
writeFileSync(
  outFile,
  `/* Generated from the running app's computed tokens. Do not edit by hand; rerun extract-tokens.mjs. */\n${block(selector, out.dark)}\n${block(`body[data-theme=light] ${selector}`, out.light)}\n`,
);
console.log(
  `dark ${Object.keys(out.dark).length} tokens, light ${Object.keys(out.light).length} tokens → ${outFile}`,
);
