# spacevibe.dev landing page

A static one-page site: `index.html`, Tailwind CSS in `src/styles.css`, and two small scripts. `src/hero.js` draws the animated hero scene and sky, and `src/main.js` loads the fonts, sets the platform-specific shortcut and download label, and runs the mobile menu.

```sh
bun install                        # from the repository root
bun run --cwd landing dev          # local preview on port 5790
bun run --cwd landing build        # writes landing/dist
```

`landing/dist` is plain static files and can be served from any host.

## Content rules

- Keep every name and figure true. Providers come from [docs/providers.md](../docs/providers.md), app strings come from the app, and release rows come from tags and [CHANGELOG.md](../CHANGELOG.md). Do not add invented metrics or percentage claims.
- The UI stages are a marketing showcase, not pixel copies of the app: busy sample data, a floating panel over each main panel, and a light pastel backdrop.
- With `prefers-reduced-motion: reduce`, nothing animates. The hero holds its "needs you" frame. The hero loop also pauses while it is off screen.
- Recently shipped is written by hand. Update it when you cut a release.
