# Changelog

## 0.1.6 — 2026-12-18

macOS builds are signed and notarized. Windows builds are not signed yet.

### Changed

- Thread rows keep only Done when you hover them (project list, Recent and threads on other computers). Pin, rename and archive are in the row's right-click menu. A project row no longer shows a pin on hover; a pinned project still shows its pin.
- The open thread row has a brighter fill and a medium-weight title, so it stands out from the sidebar.
- Sidebar hover cards open after a short pause instead of the instant the pointer lands.

### Fixed

- The folder list in the New project picker no longer squashes its rows once it needs to scroll, and its icons, search field and hints follow the approved design.

## 0.1.5 — 2026-12-18

macOS builds are signed and notarized. Windows builds are not signed yet.

### Changed

- Adding a project opens the new-thread page with a project picker: up to three folders your agents used recently, then a search for a project, a typed path (Tab completes), a GitHub repository, a folder that does not exist yet, or Finder. A picked folder becomes a project when you send the first message; "Add without a chat" adds it right away. Every add-project entry (sidebar, Space "+", ⌘K, the shortcut) opens this picker.
- ⌘K rises from the composer at its width, with the search field at the bottom next to the first result. ⌘P keeps the centred palette.
- Confirms open inside the app and name the action ("Delete thread"), show the full thread or path, and start with focus on Cancel when the action deletes something. Removing a worktree says whether its branch is deleted with it.
- Messages appear in one island just above the composer instead of at the top of the window: two in full, older ones behind "+N". Info messages close after 8 seconds; errors stay until you dismiss them.
- Menus, popovers, tooltips and pickers share one opaque surface, and menus split groups with space instead of lines. Dialogs centre in the chat column.
- The Usage, Tools, Keyboard shortcuts, Devices and Storage settings pages use the same layout as the other Settings pages.
- Headings use the UI font; the Cal Sans display font is gone.

### Removed

- The feature tour, its Tasks coachmark and the Settings "App tour" row. First-run onboarding stays.

### Fixed

- A connector that runs a command (for example `npx mcp-remote`) and takes more than 5 seconds to start no longer shows as unreachable and missing from new chats. It now has 20 seconds.
- The Usage analytics tiles no longer cut off their detail line in Settings.
- On the new-thread page, messages no longer appear at the bottom of the window at nearly full width or wrap after a few characters.

## 0.1.4 — 2026-12-17

macOS builds are signed and notarized. Windows builds are not signed yet. From 0.1.0 to 0.1.2, install it by hand: the updater in those builds never started.

### Changed

- The terminal opens as a strip under the chat (⌘J or the top-bar toggle), so the chat and the composer stay usable while a command runs. A chat can hold several shells as tabs: closing a tab ends that shell, and hiding the strip keeps them all running. Maximize gives the terminal the whole column, and a terminal-first chat opens maximized.
- ⌘W (Ctrl+W on Windows and Linux) ends a shell only when the focus is in the terminal strip or the terminal is maximized.
- Settings has new pages: Overview, then Agents, Usage and Tools, Chats, Appearance and Keyboard shortcuts, and Devices, Storage and System. Old links to a settings section open the right page, and search still finds settings by their old names.
- Open thread tabs are turned off once for existing profiles. You can turn them back on in Settings › Appearance.
- The SpaceVibe theme's greys are Graphite: a faint cool tint in the dark window, sidebar, fields and terminal, and in the light window and sidebar.

### Fixed

- A notification on screen no longer stops the terminal from taking the keyboard.

## 0.1.3 — 2026-12-17

macOS builds are signed and notarized. Windows builds are not signed yet. **Install this version by hand once:** the updater in 0.1.0 to 0.1.2 never started, so those builds cannot update to it. 0.1.3 is the first build whose updater starts.

### Changed

- The workspace is redesigned. The sidebar is 240px wide with search and New thread at the top, a view menu (Projects, Recent, Done, Snoozed), two-line thread rows, and Tasks, Code review and Settings at the bottom. Each thread shows one status glyph at its right edge: needs you, working or done. Marking a thread done moves it to Done.
- The top bar is one row: the title (or parent chain), the Git button, the terminal toggle and the right-panel toggle. Back and forward sit beside the sidebar toggle.
- Environment and Design open as tabs in the right panel, which replaces the floating Environment overlay.
- The composer uses tiles for the model, permissions, project, branch and where the chat runs, with a `+` menu and a square send button. The model menu is a searchable grid of models with an agent rail and an effort bar.
- Chats are outcome first: each turn that changed files or ran checks opens with a card showing whether it worked, with the steps folded below. Settings › Chats › Work detail sets how much of the work shows.
- The dark SpaceVibe theme has new greys and a rounder 8, 12 and 16px corner scale. The light theme and other theme packs keep their colours and corners.
- Open thread tabs are off for new profiles. Profiles that turned them on keep them.
- Switches that are on are drawn in a neutral grey instead of the accent colour.

### Removed

- The Activity view, its bell, its tour step and its `sidebar.activity` shortcut. Recent, Done and Snoozed replace it, and a stored binding for it is dropped without a message.
- The settings "Project actions", "Hand off", "Fold finished turns" and "Effort slider".

### Fixed

- The desktop updater starts. Since 0.1.0 it failed on every launch ("Cannot set properties of undefined"), so no installed app could find or download an update.
- Pull no longer fails with "cannot lock ref" when a background Git status refresh runs at the same moment.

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
