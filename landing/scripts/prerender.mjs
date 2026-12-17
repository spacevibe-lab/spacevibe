// Prerenders the landing page after `vite build`: loads the React page through
// Vite's SSR module loader, renders it to a string and writes that markup into
// dist/index.html in place of the placeholder. The page has no hydration step;
// src/main.ts only adds behaviour to the markup that is already there.

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
const PLACEHOLDER = "<!--app-html-->";

const server = await createServer({
  root,
  appType: "custom",
  logLevel: "warn",
  server: { middlewareMode: true, hmr: false },
});

try {
  const { render } = await server.ssrLoadModule("/src/entry-server.tsx");
  const target = new URL("../dist/index.html", import.meta.url);
  const template = await readFile(target, "utf8");
  if (!template.includes(PLACEHOLDER)) {
    throw new Error(
      `dist/index.html has no ${PLACEHOLDER} placeholder; was it built from index.html?`,
    );
  }
  await writeFile(
    target,
    template.replace(PLACEHOLDER, () => render()),
  );
  console.log("prerendered dist/index.html");
} finally {
  await server.close();
}
