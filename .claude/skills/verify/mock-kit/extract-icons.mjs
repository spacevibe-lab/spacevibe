// Renders the app's real icons and provider logos to SVG markup through the running dev
// server, so a mock uses the shipped glyphs instead of hand-drawn stand-ins.
// Usage: node extract-icons.mjs --url http://localhost:5911 --out icons.json
//        [--ui CheckIcon,FolderIcon,...]   (names exported by src/lib/icons.tsx)
// Output: { ui: { Name: "<svg…>" }, prov: { ProviderIcon: "<svg…>" } }
import { writeFileSync } from "node:fs";
import { loadPlaywright, need, parseArgs, waitForApp } from "./lib.mjs";

const DEFAULT_UI =
  "CheckIcon,TriangleAlertIcon,CircleAlertIcon,FolderIcon,RefreshCwIcon,ArrowUpRightIcon,LoaderCircleIcon,MinusIcon,XIcon,GitBranchIcon";

const args = parseArgs();
const url = need(args, "url", "web URL of a running instance");
const outFile = need(args, "out", "JSON file to write");
const uiNames = (typeof args.ui === "string" ? args.ui : DEFAULT_UI).split(",").filter(Boolean);

const { chromium } = await loadPlaywright();
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(url);
await waitForApp(page);
const out = await page.evaluate(async (names) => {
  const icons = await import("/src/lib/icons.tsx");
  const glyphs = await import("/src/components/providerIconGlyphs.tsx");
  // Use the same React copies the app loaded, found through Vite's prebundled deps.
  const urls = performance
    .getEntriesByType("resource")
    .map((e) => e.name)
    .filter((u) => u.includes("/.vite/deps/"));
  const find = (re) => urls.find((u) => re.test(u.split("?")[0]));
  const reactUrl = find(/\/react\.js$/);
  const clientUrl = find(/\/react-dom_client\.js$/);
  if (!reactUrl || !clientUrl) return { err: "React deps not found in the dev server" };
  // Defined inside evaluate: it runs in the page, so it cannot be hoisted.
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const unwrap = (m) =>
    m.default && !m.createElement && !m.createRoot && !m.flushSync ? m.default : m;
  const React = unwrap(await import(reactUrl));
  const Client = unwrap(await import(clientUrl));
  const Dom = unwrap(await import(find(/\/react-dom\.js$/) || clientUrl));
  const render = (Comp, props) => {
    const el = document.createElement("div");
    const root = Client.createRoot(el);
    (Dom.flushSync || ((f) => f()))(() => root.render(React.createElement(Comp, props)));
    const html = el.innerHTML;
    root.unmount();
    return html;
  };
  const ui = {};
  const prov = {};
  const missing = [];
  for (const name of names) {
    if (icons[name]) ui[name] = render(icons[name], { width: 16, height: 16 });
    else missing.push(name);
  }
  for (const name of Object.keys(glyphs))
    if (name.endsWith("Icon")) prov[name] = render(glyphs[name], { width: 20, height: 20 });
  return { ui, prov, missing };
}, uiNames);
await browser.close();
if (out.err) {
  console.error(out.err);
  process.exit(1);
}
writeFileSync(outFile, JSON.stringify({ ui: out.ui, prov: out.prov }, null, 1));
console.log(
  `${Object.keys(out.ui).length} ui, ${Object.keys(out.prov).length} provider → ${outFile}${out.missing.length ? `; not exported: ${out.missing.join(", ")}` : ""}`,
);
