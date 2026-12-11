// Shared helpers for the mock kit: argument parsing, Playwright loading from the
// repo's own dependency tree, and the window sizes the mock shell uses.
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");

// Same three window sizes as ~/.claude/templates/mock-shell.html (S / M / L).
export const SIZES = { compact: [720, 520], regular: [1000, 640], wide: [1240, 760] };

/** `--key value` and `--flag` pairs; repeated keys keep the last value. */
export function parseArgs(argv = process.argv.slice(2)) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith("--")) continue;
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) out[key] = true;
    else {
      out[key] = next;
      i += 1;
    }
  }
  return out;
}

export function need(args, key, hint) {
  if (args[key] === undefined || args[key] === true) {
    console.error(`missing --${key}${hint ? ` (${hint})` : ""}`);
    process.exit(2);
  }
  return args[key];
}

/** Playwright resolved from apps/web, so a version bump never breaks the kit. */
export async function loadPlaywright() {
  const require = createRequire(resolve(REPO_ROOT, "apps/web/package.json"));
  const mod = await import(pathToFileURL(require.resolve("playwright")).href);
  return mod.chromium ? mod : mod.default;
}

/** Waits until the web app has mounted something into #root. */
export async function waitForApp(page, timeout = 60_000) {
  await page.waitForFunction(
    () => (document.getElementById("root")?.childElementCount ?? 0) > 0,
    null,
    {
      timeout,
    },
  );
}
