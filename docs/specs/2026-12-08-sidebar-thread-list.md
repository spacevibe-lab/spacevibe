# Sidebar thread list that scans fast with many agents

Started: 2026-12-08 · Owner: repository owner · Repos: spacevibe → this checkout, the Spore redesign branch

## Goal

A developer running many coding agents in parallel can see at a glance which thread is running, which one needs them and which one failed, and what each agent is doing, without opening threads. The sidebar follows the Uniswap Spore language (structure from alignment, hairlines and outlines, not fills; color only for data) and no longer looks like the inherited Codex-style sidebar.

Approved mock: [2026-12-08-sidebar-thread-list.mock.html](2026-12-08-sidebar-thread-list.mock.html) (self-contained; buttons switch light/dark, add 20 threads, and load worst-case data). Screenshots: [dark](assets/2026-12-08-sidebar-thread-list-dark.png), [light](assets/2026-12-08-sidebar-thread-list-light.png).

## Scope

- Thread rows, project group headers, selection/hover treatment and top navigation of the sidebar.

## Out of scope

- Thread sorting and grouping options (project vs status, pinning attention threads to the top). The owner treats these as a separate sort feature.
- Inline actions on a row (an Approve button was tried and rejected).
- The right-edge status minimap (option G6) and the other unselected mock options.

## Decisions

| ID  | Owner's decision (confirmed, in English)                                                                                                                                                    | Requirement                                                                                                                                                                                                                                                                                                                                                                                | Acceptance check |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| D1  | Option F ("A+D, outline drawn into the gap") is the row layout.                                                                                                                             | Rows have no padding; 16px vertical gap between threads; title semibold, second line smaller and dimmer.                                                                                                                                                                                                                                                                                   | AC1, AC2         |
| D2  | The selected/hovered thread outline must not cost padding.                                                                                                                                  | The 1px rounded outline is drawn 7px outside the text box into the gap; text never shifts on select or hover.                                                                                                                                                                                                                                                                              | AC2              |
| D3  | Option G2 for project headers, revised: fix the five header problems the agent found (two left axes, inverted hierarchy, uppercase repo names, unequal logo weights, count read as status). | One left axis: the project logo (favicon, chosen icon, else folder; 16px, grayscale until hover) hangs in the left gutter so the repo name aligns with thread titles. Name in its real case, 13px semibold, brighter than thread meta. Hairline above each group after the first. Count and a collapse chevron show on hover and while collapsed; clicking the header collapses the group. | AC1, AC5         |
| D4  | Show the agent's message on every thread.                                                                                                                                                   | Line 2 = agent logo + latest agent message, single line, ellipsis.                                                                                                                                                                                                                                                                                                                         | AC1, AC3         |
| D5  | No agent name text, no timestamps, no diff stats, no Approve button in rows.                                                                                                                | Line 2 has only the logo (accessible name = agent) and the message; line 1 has only title and status glyph.                                                                                                                                                                                                                                                                                | AC1              |
| D6  | Status glyph sits on the right, not the left.                                                                                                                                               | One glyph at the end of line 1: spinner = running, pink dot = needs you, red outlined "!" = error, white dot = done and unseen, none = done and seen.                                                                                                                                                                                                                                      | AC1              |
| D7  | Navigation uses icons, not a stats strip or text tabs.                                                                                                                                      | Home, Canvas, Pull requests, Automations as icon buttons; active = 1px outline, no fill; styled tooltip with the name; PR count badge.                                                                                                                                                                                                                                                     | AC1              |
| D8  | No vertical icon rail, no per-row cards, no colorful fills.                                                                                                                                 | Separation by whitespace and hairlines only.                                                                                                                                                                                                                                                                                                                                               | AC1              |
| D9  | Dark mode is the reference look.                                                                                                                                                            | Dark surface `#131313` shared by sidebar and chat, separated by a 1px line.                                                                                                                                                                                                                                                                                                                | AC1              |

## Inferred, not decided

| Line                                                                                                                                                                                     | Source                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| Agent logos keep their brand colors (G1 monochrome logos not chosen).                                                                                                                    | owner picked F + G2 only   |
| G3 clarity fixes (secondary text contrast, stronger selected outline, unseen titles stay bright) are not applied. Light-mode secondary text `#A8A8A8` on white is ~2.4:1, below WCAG AA. | open, recommended to apply |
| G5 line-2 cleanup (strip text repeated by the glyph, shorten paths, no blinking) is not applied.                                                                                         | open                       |
| Agent logos and project icons reuse `ProviderIcon` and `ProjectSidebarIcon`.                                                                                                             | app convention             |

## Behavior and error cases

- Empty title shows an italic "untitled" placeholder; empty message shows a "no messages yet" placeholder.
- Titles and messages with HTML render as text. Long titles, URLs, paths, agent names and project names truncate with an ellipsis and never leave the sidebar.
- Vietnamese, CJK and RTL text render correctly; an unknown agent without a logo gets a generic bot icon.
- Keyboard ↑/↓ moves the selection.

## Acceptance criteria

1. Screenshot of the built sidebar (dark and light) beside the mock screenshots matches D1–D9.
2. Selecting or hovering a thread moves no text (measured 0px shift) and the outline does not touch neighboring rows.
3. With the mock's worst-case data, no row element extends past the sidebar edge and no title overlaps the status glyph.
4. `bun run check` and the affected sidebar browser tests pass.
5. Project name and thread titles share one left edge (measured equal), and collapsing a project hides its threads and sets `aria-expanded=false`.

## Open questions

- Apply G3 clarity fixes? Recommended: yes, they fix contrast and state bugs without changing the look.

## Status

- Done: direction explored in 8 concepts plus variants; F + G2 approved; clean mock and screenshots committed.
- Remaining: decide G3; implement in `apps/web/src/components/Sidebar.tsx` (thread row via `resolveThreadRowClassName` in `Sidebar.logic.ts`, project header, nav) and remove the AppRail.
- Checkout / branch / PR: this worktree, the Spore redesign branch, no PR.
- Checks run: mock rendered headless (dark, light, worst-case data) → 0 overflow, 0 overlap, 0 page errors.
- Blockers: none.

/goal The sidebar in the dev app matches the approved mock in dark and light, passes AC2 and AC3 measurements, and `bun run check` passes.
