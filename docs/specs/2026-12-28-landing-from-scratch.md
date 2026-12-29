# Winch: landing page from scratch

Started: 2026-12-28 · Owner: mxrsv · Repo: this one
Status: built in `site/`, look approved by the owner ("ok ổn", 2026-12-28). Live at `spacevibe.dev` since 2026-12-28, from commit `63654a4` (LR2-6).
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
| LR2-6 | The page goes live at `spacevibe.dev` now, without waiting for a Winch release (WEB0b dropped). `spacevibe.dev` is the only address: `www` leads to it, and `winch.spacevibe.dev` is not used. | "Chuyển ngay" on the card that named the move, the lost pages and the dropped gate, then "không dùng winch nữa, tất cả dùng spacevibe.dev" (2026-12-28) |
| LR2-7 | The page names the product SpaceVibe, not Winch (SV19), so the brand and the product are one name: the logo stands alone in the header, and the open-source card carries its mark. | "đổi thành spacevibe luôn" (2026-12-28) |
| LR2-8 | The logo is in colour, no longer black and white: the four slices of the B1 mark run from peach through coral and magenta to violet (set M2, "Hoàng hôn"), with one set of values for dark grounds and one for light. The app's icon and sidebar carry the same mark. | "cảm giác logo của repo này nó cứ kiểu cơ bản ấy nhỉ ? kiểu cứ đen trắng cơ bản ấy", then "ok thử", then "M2. Hoàng hôn" on the card with the colour sets (2026-12-29) |
| LR2-9 | The mark is an eclipse: a champagne ring that thins to one side, with a point of light on its edge. This replaces the sunset colours of LR2-8 and the sliced planet of LR2-3; the drawn wordmark of LR2-3 stays. An astronaut's helmet was picked first and dropped before it was merged. The app's icon and sidebar carry the same mark. | "đổi logo, không dùng logo hoàng hôn nữa", then "thử làm mấy loại logo khác đi", then "ok chọn 3" on six kinds of logo, 3 being "nhật thực" (2026-12-29) |

Chosen by the agent, open to the owner's eye:

- **What is taken from the reference and what is not.** Taken: the centred first screen with tabs over an app window, near-black ground, bold centred headlines, blue pill buttons, rounded grey cards, the order of the sections, the light and dark themes. Not taken: its words, logo, pictures and code. Every word, picture and line here is Winch's own.
- **Left out because Winch has no such fact**: price, testimonials, user counts, badges, a download button, a film, site search. The pricing card became the open-source card; the table against macOS apps became a table against the agents' own files.
- **Light, dark or system**, by three radio buttons that the stylesheet reads. No script sets it and nothing is stored, so a reload goes back to the system's choice. The app's pictures stay dark, because the app is dark only (PT4).
- **The logo** (the eclipse of LR2-9 with the wordmark of LR2-3) is in the header, the footer, the favicon, the touch icon, the 404 page and `og.jpg`; in the header it stands alone, and the open-source card carries its mark (LR2-7). On a phone the header shows the mark alone, because the logo set allows the wordmark from 24 px up only.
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

Passed on 2026-12-28 (LR2-6): the owner approved the page by eye and then the move. A later deployment still needs the owner's word; an agent never deploys the page or changes a domain or DNS on its own. A change that adds a download button also needs a Winch build as the latest release (LR2-R3).

What the move changed, all in Vercel and nothing in DNS: `spacevibe.dev` and `www.spacevibe.dev` went from the project `spacevibe-hub` to `winch`, `spacevibe.dev` serves production, `www` answers 307 to it, and `winch.spacevibe.dev`, which never had a DNS record, left the project.

Checked on the live domain that day: the page and its pictures, 404 for an unknown path, `/deck` to `deck.spacevibe.dev`, `/live` to `active.spacevibe.dev`, and `/free-tier`, `/en` and `/vi` to the page. `/vote` and `/api` had no page left on the Hub and have no redirect.

To go back: in the project `spacevibe-hub`, add both domains again and make `spacevibe.dev` redirect to `www`, as it did. That project is kept for this.
