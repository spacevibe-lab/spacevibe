// Builds a mock from the mock shell template plus the mock's own CSS and JS, filling in the
// app's real icons, the SpaceVibe mark and the web fonts the app loads.
// Usage: node build-mock.mjs --css a.css,b.css --js a.js,b.js --icons icons.json --out index.html
//        [--template ~/.claude/templates/mock-shell.html]
// CSS goes into the shell's "MOCK: stage CSS" block in the order given (generated tokens first,
// then base/alias.css, then layout). JS goes into the "MOCK: declaration" block (base/helpers.js
// first). Placeholders filled: __ICONS_UI__, __ICONS_PROV__ (from --icons), __LOGO_PATHS__.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";
import { REPO_ROOT, need, parseArgs } from "./lib.mjs";

const CSS_MARK = "/* ---------- MOCK: stage CSS (replace this demo) ---------- */";
const JS_MARK = "/* ---------- MOCK: declaration (replace this demo) ---------- */";
const SHELL_JS = "/* ---------- SHELL (do not edit) ---------- */\n(() =>";

const args = parseArgs();
const list = (key) =>
  need(args, key)
    .split(",")
    .filter(Boolean)
    .map((file) => readFileSync(file, "utf8"))
    .join("");
const templatePath =
  typeof args.template === "string"
    ? args.template
    : resolve(homedir(), ".claude/templates/mock-shell.html");
if (!existsSync(templatePath)) {
  console.error(`mock shell template not found: ${templatePath} (pass --template)`);
  process.exit(2);
}
const outFile = need(args, "out", "HTML file to write");
const css = list("css");
let js = list("js");

if (js.includes("__ICONS_")) {
  const icons = JSON.parse(
    readFileSync(need(args, "icons", "icons.json from extract-icons.mjs"), "utf8"),
  );
  js = js
    .replace("__ICONS_UI__", JSON.stringify(icons.ui))
    .replace("__ICONS_PROV__", JSON.stringify(icons.prov));
}
if (js.includes("__LOGO_PATHS__")) {
  const svg = readFileSync(resolve(REPO_ROOT, "apps/web/public/spacevibe-logo.svg"), "utf8");
  const paths = [...svg.matchAll(/<path[^>]*\sd="([^"]+)"/g)]
    .map((m) => `<path fill="currentColor" d="${m[1]}"/>`)
    .join("");
  js = js.replace("__LOGO_PATHS__", paths);
}

let html = readFileSync(templatePath, "utf8");
const cssStart = html.indexOf(CSS_MARK) + CSS_MARK.length;
const cssEnd = html.indexOf("</style>", cssStart);
const jsStart = html.indexOf(JS_MARK) + JS_MARK.length;
const jsEnd = html.indexOf(SHELL_JS, jsStart);
if (cssStart < CSS_MARK.length || cssEnd < 0 || jsStart < JS_MARK.length || jsEnd < 0) {
  console.error("template markers not found; is this mock shell v2?");
  process.exit(2);
}
html = `${html.slice(0, cssStart)}\n${css}${html.slice(cssEnd, jsStart)}\n${js}\n${html.slice(jsEnd)}`;

// The app loads its display face (Cal Sans) and alternates from Google Fonts in
// apps/web/index.html; the mock loads the same sheet so headings render like the app.
const fontHref = readFileSync(resolve(REPO_ROOT, "apps/web/index.html"), "utf8").match(
  /href="(https:\/\/fonts\.googleapis\.com\/css2\?[^"]+)"/,
)?.[1];
if (fontHref) html = html.replace("</head>", `<link rel="stylesheet" href="${fontHref}">\n</head>`);

writeFileSync(outFile, html);
console.log(`wrote ${outFile}`);
