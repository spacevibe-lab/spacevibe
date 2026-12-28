# Winch: landing page from scratch

Started: 2026-12-28 · Owner: mxrsv · Repo: this one
Status: built in `site/`, look approved by the owner ("ok ổn", 2026-12-28). Not deployed.
Replaces the [landing spec of 2026-11-05](2026-11-05-spacevibe-landing.md), all of it: its look, structure, copy, drawings and ledger (L1 to L42) bind nothing here. Two facts were carried over because they are about the domain, not the page: the redirects of `site/vercel.json` (SV16, changed by LR2-5) and the owner's deploy gates below.

## Goal

A developer who runs Claude Code or Codex understands in the first screen what Winch is, sees the real app, and knows how to get it today.

## Decisions

| Id | Decision | Owner's words |
| --- | --- | --- |
| LR2-1 | The whole landing page is built again from zero, with no tie to the old one. | "tôi cần build cả landing page lại từ đầu, không liên quan đến landingpage cũ gì nữa" (2026-12-28) |
| LR2-2 | The page follows the layout, rhythm and style of [mactoolbox.app](https://mactoolbox.app/). This replaces the first look, a yellow page with a drawn winch, which the owner questioned. | "tại sao lại có màu vàng ở đây", then "https://mactoolbox.app/ làm theo giống landinpage này đi" (2026-12-28) |
| LR2-3 | The page carries the spacevibe logo, set B1 of 2026-12-28 (a planet cut into four slices, with a drawn wordmark). | "giờ gắn vào landing page đi" (2026-12-28) |
| LR2-4 | The page is served at `spacevibe.dev`, not at `winch.spacevibe.dev`. This replaces the domain in SV10 and SV16; the Go module path (D-7) stays. | "winch có thể tôi dùng domain là spacevibe.dev luôn", then "spacevibe.dev" when asked to choose between the two (2026-12-28) |
| LR2-5 | The old Hub pages `/deck` and `/free-tier` are dropped, not moved to `kyant.dev`. This replaces the `kyant.dev` redirects and the order of SV16; the `/live` family stays. | "bỏ luôn", asked whether to move the two pages first or drop them (2026-12-28) |

Chosen by the agent, open to the owner's eye:

- **What is taken from the reference and what is not.** Taken: the centred first screen with tabs over an app window, near-black ground, bold centred headlines, blue pill buttons, rounded grey cards, the order of the sections, the light and dark themes. Not taken: its words, logo, pictures and code. Every word, picture and line here is Winch's own.
- **Left out because Winch has no such fact**: price, testimonials, user counts, badges, a download button, a film, site search. The pricing card became the open-source card; the table against macOS apps became a table against the agents' own files.
- **Light, dark or system**, by three radio buttons that the stylesheet reads. No script sets it and nothing is stored, so a reload goes back to the system's choice. The app's pictures stay dark, because the app is dark only (PT4).
- **spacevibe is the brand, Winch the product** (LR2-3): the logo is in the header, the footer, the favicon, the touch icon, the 404 page and `og.jpg`; the word Winch stands beside it, and the open-source card keeps the Winch mark. On a phone the header shows the mark alone, because the logo set allows the wordmark from 24 px up only.
- **The system typeface**, as the reference has: San Francisco on a Mac. The app keeps Inter.
- **Real pictures**: each one is the real app on a synthetic home, taken by [`scripts/site-shots.sh`](../../scripts/site-shots.sh).
- **Plain CSS, no Tailwind.** One stylesheet for one page. Icons are Lucide, the ones of the app's sidebar.

## Requirements

| Id | Requirement |
| --- | --- |
| LR2-R1 | The first screen names the product, says what it does, names both agents and shows the real Inbox. |
| LR2-R2 | The page covers the jobs of PRODUCT.md (PD5): Control, Balance, Watch, Clean up. Each claim is true of `main`; what is only planned or in an open pull request is not shown. |
| LR2-R3 | No download button until a release of Winch exists: `releases/latest` is still the deprecated `v0.1.0`. The page leads to the repository and to building from source, and says that there is no download yet. |
| LR2-R4 | Readable from 320 px up with no sideways scroll, in both themes. A phone gets its own cut of each picture. |
| LR2-R5 | No motion except hover and focus changes and smooth scrolling, all off under reduced motion. The tabs work with the arrow keys. |
| LR2-R6 | No form that sends anything, no tracker, no request to another host. |

Checks: `cd site && npm run lint && npm run build && node --test tests/*.test.mjs`, and the built page looked at from 320 to 1920 px.

## Deploy gates

An agent never deploys the page or changes DNS on its own. In this order:

1. The owner approves the built page by eye.
2. The owner says to deploy it, then to point `spacevibe.dev` at it (WEB1 to WEB3 of the [go-core plan](../plans/2026-11-07-go-core-and-spacevibe-identity.md)).

The redirects no longer wait for `kyant.dev` (LR2-5). Old addresses still land somewhere: `/deck` on `deck.spacevibe.dev`, `/free-tier`, `/en` and `/vi` on this page. `/vote` and `/api` had no page left on the Hub and answer 404.

Seen from outside on 2026-12-28: `spacevibe.dev` is live on Vercel and serves the Hub: its home page (Deck, TinySift, Reins, Portfolio and the Discord link), `/deck` and `/free-tier`, each in Vietnamese and English. `/vote` already answers 404 there, `/live` already goes to `active.spacevibe.dev`, and `winch.spacevibe.dev` has no DNS record. `kyant.dev` answers 404 for `/deck`, `/free-tier`, `/vote`, `/en` and `/vi`, which is why nothing here points there any more.

Open for the owner: the [old landing spec](2026-11-05-spacevibe-landing.md) also held the page until a Winch build is the latest release (WEB0b), because its button led there. This page offers no download (LR2-R3), so the agent proposes to drop that gate; it stands until the owner says so. The change that adds a download button needs it either way.
