// Build config for the spacevibe.dev landing page. `vite build` bundles the
// client script and CSS; scripts/prerender.mjs then writes the page markup into
// dist/index.html. In `vite dev` the plugin below renders the same markup per
// request.

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin, type ViteDevServer } from "vite";

/** Placeholder in index.html that the server-rendered page replaces. */
export const APP_PLACEHOLDER = "<!--app-html-->";

function renderPageInDev(): Plugin {
  let server: ViteDevServer | undefined;
  return {
    name: "landing-render-page",
    apply: "serve",
    configureServer(devServer) {
      server = devServer;
    },
    async transformIndexHtml(html) {
      if (!server) return html;
      const entry = await server.ssrLoadModule("/src/entry-server.tsx");
      return html.replace(APP_PLACEHOLDER, (entry as { render: () => string }).render());
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), renderPageInDev()],
  // One copy of React for the page and for the glyphs imported from apps/web.
  resolve: { dedupe: ["react", "react-dom"] },
  server: { port: 5790 },
});
