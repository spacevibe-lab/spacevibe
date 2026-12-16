# Changelog

## 0.1.2 — 2026-12-16

macOS builds are signed and notarized. Windows builds are not signed yet. Same changes as 0.1.2-beta.3.

### Changed

- The Diff tab in the right panel has a new layout: one source menu (Changes, Turns, Compare with) with the Git button beside it, the file count with previous and next change, jump to file and view options on a second row, and no close button (the tab closes it). Long lines wrap and files stack by default; both stay switchable in view options. File rows drop the file-type icon, and the change-marker rail starts off. Split panes and the editor rail keep the classic Diff.
- The macOS DMG window has SpaceVibe artwork.

### Fixed

- The Windows installers use their own GUIDs. Before, installing or updating SpaceVibe could uninstall another app that shared them, and the reverse. A Windows install of 0.1.1 keeps a stale Add/Remove Programs entry after this update.
- In the dark theme, the Diff tab's removed-line counts (−N) meet 4.5:1 contrast.
- Turning Don't save off on a new chat after the app reloads now keeps the chat. Before, leaving it still deleted the chat.
- Background Droid and Cursor runs (model discovery, commit messages, composer suggestions) no longer open a browser login page when the CLI is signed out. Only a chat you start can ask you to sign in.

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
