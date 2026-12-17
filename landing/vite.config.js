// Static build of the spacevibe.dev landing page: one HTML page, Tailwind CSS
// and a small hero script. `vite build` writes landing/dist.

import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [tailwindcss()],
  server: { port: 5790 },
});
