// Server entry: renders the whole page to a string. scripts/prerender.mjs
// (build) and the dev plugin in vite.config.ts call `render()`.

import { renderToString } from "react-dom/server";
import { Page } from "./components/Page";

export function render(): string {
  return renderToString(<Page />);
}
