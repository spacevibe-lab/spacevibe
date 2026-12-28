# Winch: landing page from scratch

Started: 2026-12-28 · Owner: mxrsv · Repo: this one
Status: built in `site/`; waits for the owner's eye. Not deployed.
Replaces the [landing spec of 2026-11-05](2026-11-05-spacevibe-landing.md), all of it: its look, structure, copy, drawings and ledger (L1 to L42) bind nothing here. Two facts were carried over because they are about the domain, not the page: the redirects of `site/vercel.json` (SV16) and the owner's deploy gates below.

## Goal

A developer who runs Claude Code or Codex understands in the first screen what Winch is, sees the real app, and knows how to get it today.

## Decisions

| Id | Decision | Owner's words |
| --- | --- | --- |
| LR2-1 | The whole landing page is built again from zero, with no tie to the old one. | "tôi cần build cả landing page lại từ đầu, không liên quan đến landingpage cũ gì nữa" (2026-12-28) |

Chosen by the agent, open to the owner's eye:

- **The page looks like the machine Winch is named after**: winch-yellow, ink, concrete and bare metal, with one drawing of a winch that lifts the app window. The yellow is the page's ground, not a state colour of the app ([PRODUCT.md](../../PRODUCT.md), Colour); the app keeps its own look inside the pictures.
- **Light page, dark app.** The app's dark window is the load on a bright ground, so it is the first thing seen.
- **Real pictures instead of drawings.** Every page the site names is built now, so each picture is the real app on a synthetic home, taken by [`scripts/site-shots.sh`](../../scripts/site-shots.sh).
- **Archivo** (OFL) is the one typeface, wide for headlines. Space Grotesk and Inter left the site; the app keeps Inter.
- **Plain CSS, no Tailwind.** One stylesheet for one page; the site has three dependencies: Next.js, React and React DOM.

## Requirements

| Id | Requirement |
| --- | --- |
| LR2-R1 | The first screen names the product, says what it does, names both agents and shows the real Inbox. |
| LR2-R2 | One section per job in the order of PRODUCT.md (PD5): Control, Balance, Watch, Clean up. Each claim is true of `main`; what is only planned or in an open pull request is not shown. |
| LR2-R3 | No download button until a release of Winch exists: `releases/latest` is still the deprecated `v0.1.0`. The page leads to the repository and to building from source, and says that there is no download yet. |
| LR2-R4 | Readable from 320 px up with no sideways scroll. A phone gets its own cut of each picture. |
| LR2-R5 | One motion: the winch lifts the window once on load. None under reduced motion, none that loops. |
| LR2-R6 | No form, no tracker, no request to another host. |

Checks: `cd site && npm run lint && npm run build && node --test tests/*.test.mjs`, and the built page looked at from 320 to 1920 px.

## Deploy gates

An agent never deploys the page or changes DNS on its own. In this order:

1. The owner approves the built page by eye.
2. The owner says to deploy it, then to point `winch.spacevibe.dev` at it (WEB1 to WEB3 of the [go-core plan](../plans/2026-11-07-go-core-and-spacevibe-identity.md)).

The old gate WEB0b, a Winch build as the latest release, no longer holds the page back, because the page offers no download (LR2-R3). The change that adds the button needs it.
