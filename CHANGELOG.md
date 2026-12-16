# Changelog

## 0.1.1 — 2026-12-16

**First signed SpaceVibe release.** macOS builds are signed and notarized. Windows builds are not signed yet. Same changes as 0.1.1-beta.1.

### Changed

- First-run onboarding is three steps. The agents step has no switches, and the import step offers your five most recent projects.
- The composer is one card under the heading on the empty Home landing ("What are we building?"), over a faint dot band that now runs behind the header too.
- The sidebar and the right dock are floating cards. The app rail became a four-tab bar inside the sidebar, and New thread and Add project sit in the logo row.
- The right dock opens at 40% of the window, never narrower than 360px.
- New SpaceVibe mark (the ribbon V), with matching Beta and Dev icons.
- Icons across the app come from one set (Lucide).
- Hubs are hidden. Existing hub data stays on disk untouched.
- Product analytics and the Remote billing check were removed.
- SSH hosts are no longer Beta-only.

### Fixed

- Antigravity background checks no longer open a sign-in page.
- Primary buttons keep AA contrast on every accent colour.
- English UI text no longer uses em dashes.

## 0.1.1-beta.1 — 2026-12-15

**First signed SpaceVibe Beta.** Installs as the separate SpaceVibe Beta app with its own data (`~/.spacevibe-beta`) and update feed.

### Changed

- First-run onboarding is three steps. The agents step has no switches, and the import step offers your five most recent projects.
- The composer is one card under the heading on the empty Home landing ("What are we building?"), over a faint dot band that now runs behind the header too.
- The sidebar and the right dock are floating cards. The app rail became a four-tab bar inside the sidebar, and New thread and Add project sit in the logo row.
- The right dock opens at 40% of the window, never narrower than 360px.
- New SpaceVibe mark (the ribbon V), with matching Beta and Dev icons.
- Icons across the app come from one set (Lucide).
- Hubs are hidden. Existing hub data stays on disk untouched.
- Product analytics and the Remote billing check were removed.
- SSH hosts are no longer Beta-only.

### Fixed

- Antigravity background checks no longer open a sign-in page.
- Primary buttons keep AA contrast on every accent colour.
- English UI text no longer uses em dashes.

## 0.1.0 — 2026-12-07

**Initial SpaceVibe release.**

### Highlights

- Local-first multi-provider coding-agent workspace across desktop, web, server, and CLI.
- Isolated task threads with Git worktrees, integrated terminals, browser verification, and pull-request workflows.
- Unified SpaceVibe desktop identity (`dev.spacevibe.app`), local data home (`~/.spacevibe`), and CLI (`spacevibe`).
