# spacevibe.dev landing page

A static one-page site written as React 19 components and Tailwind CSS, prerendered to plain HTML at build time. The page has no hydration step: the markup is already complete in `dist/index.html`, and the client script only adds behaviour to it.

| Path                    | Role                                                                                                                                                                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `index.html`            | Template: head, body classes and the `<!--app-html-->` placeholder                                                                                                                                                                    |
| `src/components/`       | The page: `Page.tsx` composes `Header`, `Hero`, `Workflow` (with the four `stages/`), `SameWindow`, `ProvidersGrid`, `RecentlyShipped`, `ClosingCta` and `Footer`. Copy and repeated rows live in data arrays at the top of each file |
| `src/entry-server.tsx`  | `render()` returns the page as an HTML string with `renderToString`                                                                                                                                                                   |
| `scripts/prerender.mjs` | After `vite build`, loads `entry-server.tsx` through Vite's SSR loader and writes the string over the placeholder in `dist/index.html`                                                                                                |
| `src/main.ts`           | Client entry: fonts, CSS, then `platform.ts` (shortcut and download labels), `heroLoop.ts` (hero beats and pause) and `mobileMenu.ts`                                                                                                 |
| `src/styles.css`        | Theme, page rules, hero scene and sky                                                                                                                                                                                                 |

Provider marks come from `apps/web/src/components/providerIconGlyphs.tsx` through `ProviderMark.tsx`, so the page uses the same logos as the app.

```sh
bun install                        # from the repository root
bun run --cwd landing dev          # local preview on port 5790 (renders the page per request)
bun run --cwd landing build        # vite build, then prerender; writes landing/dist
```

`landing/dist` is plain static files and can be served from any host. The hero is prerendered at beat 1 (beat 2 under reduced motion, through CSS), so nothing changes when the script loads, except that the platform labels switch from the macOS defaults.

## Content rules

- Keep every name and figure true. Providers come from [docs/providers.md](../docs/providers.md), app strings come from the app, and release rows come from tags and [CHANGELOG.md](../CHANGELOG.md). Do not add invented metrics or percentage claims.
- The UI stages are a marketing showcase, not pixel copies of the app: busy sample data, a floating panel over each main panel, and a light pastel backdrop.
- With `prefers-reduced-motion: reduce`, nothing animates. The hero holds its "needs you" frame. The hero loop also pauses while it is off screen.
- Recently shipped is written by hand. Update it when you cut a release.
