# SpaceVibe site

The public page for `spacevibe.dev`: Next.js 16 (App Router, static export) and one plain stylesheet. It has no server, no data fetching and no form; `next build` writes `out/`, which any static host serves as-is.

| Command         | Purpose                                                   |
| --------------- | --------------------------------------------------------- |
| `npm run dev`   | Dev server on `http://localhost:3000`                     |
| `npm run build` | Static export into `out/` (also the typecheck)            |
| `npm run lint`  | ESLint                                                    |
| `node --test tests/*.test.mjs` | `vercel.json` redirects (live family, old Hub pages, no shadowing) and the landing facts |

Layout: `app/` (layout, page, 404 and `globals.css`, the only stylesheet), `components/content.ts` (links, facts and picture sizes), `components/tour.tsx` (the tabs over the app window), `components/theme.tsx` (light, dark or system, read by the stylesheet), `components/shot.tsx` (a picture, with its own cut for a phone), `components/icon.tsx` (the icons of the app's sidebar), `public/app/` (the pictures), `public/brand/` (the agents' marks).

The pictures are the real app on a synthetic home, never a real `~/.claude`. `scripts/site-shots.sh` retakes them (on Linux: `xvfb-run -a scripts/site-shots.sh`); which page, state and cut each one shows is in `app/test/site-shots/shots.spec.ts`. `public/og.jpg` is `og/og.html` drawn at 1200 x 630: retake it when the headline, the logo or the Inbox picture changes. The spacevibe logo in `components/spacevibe-logo.tsx`, the favicons and the touch icon are the files of the logo set, unchanged.

`vercel.json` holds the redirects (`output: "export"` rules out `next.config` ones): the `/live` family goes to `https://active.spacevibe.dev`, `/deck` goes to Deck's own site, `https://deck.spacevibe.dev`, and `/free-tier`, `/en` and `/vi` go to `/` (LR2-5). All of these except `/live` are temporary redirects, because a browser keeps a permanent one and the old pages would stay broken if the domain went back. Hub's own `/` is not redirected; this site serves it.

Deploy: the Vercel project is `winch` in the team `mxrsv-dev` (Next.js preset, Root Directory `site`, Node 24.x), created 2026-11-24 and not connected to Git, so a push deploys nothing. A deployment is made with `vercel deploy` from the repository root of a clean export of the commit (`git archive <commit> | tar -x -C <folder>`, then `vercel link --yes --team mxrsv-dev --project winch` there, which keeps `.vercel/` and the `.env.local` it writes out of this checkout). Two traps: the first deployment of a project becomes its production deployment even without `--prod`, and Vercel then adds a `*.vercel.app` address that is public, because the project's protection covers every address except the project's own domains; that address was removed, and `vercel curl <url>` reads a protected deployment (it adds a bypass secret to the project: remove it afterwards). `spacevibe.dev` serves the production deployment since 2026-12-28, so `vercel deploy --prod` changes the public page at once: try a preview first, and only on the owner's word. What the move changed and how to go back is in the landing spec.

Routes: `/` only, plus `404.html` from `app/not-found.tsx`. Decisions, requirements and deploy gates are in the [landing spec](../docs/specs/2026-12-28-landing-from-scratch.md).
