---
name: SpaceVibe
description: A multi-provider coding-agent workspace; quiet neutral chrome that lets the agents' work lead.
colors:
  spacevibe-pink: "#e34998"
  spacevibe-pink-deep: "#c42878"
  canvas-dark: "#131313"
  panel-dark: "#1b1b1b"
  control-dark: "#242426"
  ink-dark: "#fcfcfc"
  canvas-light: "#f9f9f9"
  surface-light: "#ffffff"
  control-light: "#f2f2f5"
  ink-light: "#0d0d0d"
  diff-added: "#00a240"
  diff-removed: "#e02e2a"
  beta-blue: "#2e7ff2"
typography:
  display:
    fontFamily: "Cal Sans, -apple-system, BlinkMacSystemFont, Segoe UI, system-ui, sans-serif"
    fontWeight: 400
  ui:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
  ui-lg:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 500
  ui-sm:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
  ui-xs:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 400
  mono:
    fontFamily: "JetBrains Mono Variable, JetBrains Mono, SF Mono, SFMono-Regular, Consolas, Menlo, monospace"
    fontSize: "12px"
    fontWeight: 400
rounded:
  menu-item: "8px"
  md: "8px"
  lg: "10px"
  input: "12px"
  menu: "14px"
  card: "16px"
  dialog: "22px"
  cta: "9999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "6": "24px"
components:
  button-primary:
    backgroundColor: "{colors.spacevibe-pink}"
    textColor: "{colors.ink-dark}"
    rounded: "{rounded.cta}"
    height: "32px"
    padding: "0 12px"
  button-tint:
    textColor: "{colors.spacevibe-pink}"
    rounded: "{rounded.lg}"
    height: "32px"
    padding: "0 12px"
  button-neutral:
    backgroundColor: "{colors.control-dark}"
    textColor: "{colors.ink-dark}"
    rounded: "{rounded.lg}"
    height: "32px"
    padding: "0 12px"
  button-small:
    rounded: "{rounded.md}"
    height: "28px"
    padding: "0 12px"
  icon-button:
    rounded: "{rounded.md}"
    size: "28px"
  list-row:
    rounded: "{rounded.menu-item}"
    height: "28px"
    padding: "0 8px"
  input:
    backgroundColor: "{colors.control-dark}"
    rounded: "{rounded.input}"
    height: "32px"
    padding: "0 12px"
  card:
    backgroundColor: "{colors.panel-dark}"
    rounded: "{rounded.card}"
    padding: "12px"
  menu:
    backgroundColor: "{colors.panel-dark}"
    rounded: "{rounded.menu}"
    padding: "4px"
  dialog:
    backgroundColor: "{colors.panel-dark}"
    rounded: "{rounded.dialog}"
    padding: "24px"
---

# Design System: SpaceVibe

This file records the visual system the app already ships (the "SpaceVibe Preset A Tuned" theme and the Wave 2 base kit). It describes the incumbent design for refinement; it is not a redesign brief. The source of truth for values is the code: `apps/web/src/index.css` (`@theme` and `:root`), `apps/web/src/theme/theme.logic.ts` and `theme.seed.generated.ts`, and the primitives in `apps/web/src/components/ui/`. When code and this file disagree, fix this file in the same commit. Engineering rules for UI work (authorization, reuse, tests) stay in [AGENTS.md](AGENTS.md).

## Overview

**Creative North Star: "Spore Floating"**

SpaceVibe is a tool people keep open all day while several agents work at once. The chrome stays quiet so the agents' output, diffs and status lead. The window is a neutral field; the sidebar and the right dock float on it as two cards, and the main column sits directly on the window background. Nothing else is boxed.

The mood is calm, precise and lightly decorated. Most of every screen (about 88% in the reference measurements) is neutral surface. The accent appears on well under 1% of a page: the one primary action of a region, the selected item, and focus. Regions separate by spacing and fill, not by lines. Type is small and dense (13px base) and always follows the size the user chose in Settings.

Users can change theme, accent and fonts in Settings; every rule here is written against tokens so it holds for any theme, with SpaceVibe's own preset as the reference values.

**Key Characteristics:**

- Neutral surfaces first; accent is a signal, never a fill for large areas.
- Two floating cards (sidebar, right dock) on a flat window; the main column is not a card.
- No divider lines between stacked regions; 1px rings stay only around cards, inputs, menus, popovers and toasts.
- Two control heights (28px, 32px), three icon sizes (16, 14, 20px), one spacing scale (4/8/12/16/24px), two font weights (400, 500).
- Concentric radii: 8px items inside 14px menus, 12px fields, 16px cards, 22px dialogs; only the primary text CTA is a pill.

## Colors

A near-monochrome palette with a single pink accent that follows the user's chosen accent at runtime.

### Primary

- **SpaceVibe Pink** (#e34998, dark theme) and **SpaceVibe Pink Deep** (#c42878, light theme): the accent. Used for the one primary action of a region, the tint tier (`--primary-tint*`, accent text on a 12% accent fill), the selected thread row's leading bar, and focus. Text on the solid accent follows the On-Fill Text Rule below; accent text on the tint fill is kept at AA by the clamp in `--primary-tint-foreground`.

### Neutral

- **Canvas** (#131313 dark / #f9f9f9 light): the window background and the main column.
- **Panel** (#1b1b1b dark / #ffffff light): the floating cards (sidebar, right dock), menus, popovers, dialogs, and inner surfaces that must lift off the flat main column (composer, summary and notice cards).
- **Control** (#242426 dark / #f2f2f5 light): neutral button and input fills.
- **Ink** (#fcfcfc dark / #0d0d0d light): body text. Secondary text uses `muted-foreground`, a neutral-500 mix; tertiary uses `--color-text-foreground-tertiary`.
- **Hairline**: `--border` at 5% black (light) or about 10% white (dark); `--app-surface-divider` is 60% of it for the vertical pane splits inside a route.

### Status and semantic

- **Diff Added** (#00a240) and **Diff Removed** (#e02e2a): diff figures and decorations, coloured only, never enlarged.
- Status tints (`--status-success`, `--status-failure`, `--status-open`, `--status-merged`, `--status-neutral`) are the one source of colour for PR state glyphs, check glyphs and the checks ring. `--destructive/success/warning-foreground` are on-fill ink only; text on a tint uses the role token itself.
- **Beta Blue** (#2e7ff2, with `--beta-gradient`): the Beta brand pill and update pill only.

### Named Rules

**The Signal-Only Accent Rule.** Accent marks one primary action per region, the current selection and focus. It never fills a panel, header, banner or large background.

**The On-Fill Text Rule.** Text and icons on the solid accent fill (solid button, send) are white on SpaceVibe's own pink, in dark (3.7:1) as in light. Why: the label is a short 500-weight word on a 32px fill, and Uniswap ships the same pairing. A user-picked accent goes through the AA clamp in `pickReadablePrimaryForeground` (`apps/web/src/theme/theme.logic.ts`), which switches to dark ink below 4.5:1, because the app cannot vet a colour it has never seen. `apps/web/src/theme/theme.logic.test.ts` pins both.

**The Token-Not-Hex Rule.** Components read colour roles (`bg-primary`, `text-muted-foreground`, `--status-*`), never a hex value, because the user's theme and accent replace the reference palette at runtime.

## Typography

**UI font:** the theme's UI family, falling back to the platform system stack (-apple-system, Segoe UI, system-ui). **Display font:** `--font-display` names Cal Sans (a single semibold-looking cut, set at normal weight). The app does not bundle it: `apps/web/index.html` loads it from Google Fonts without blocking first paint, so display text renders in the UI font until the sheet arrives, and stays in it offline. **Mono:** the theme's code family, falling back to JetBrains Mono.

Every UI size derives from the base the user picks in Settings (default 13px) through `getAppTypographyScale` (`apps/web/src/lib/appTypography.ts`) and is applied with the `text-ui*` and `text-chat*` utilities. Line heights are Tailwind defaults. No new text size or line-height rule is added without a decision.

### Hierarchy

- **Display** (`font-display`, fixed size): dialog titles and large headings only; the one place a fixed size is allowed.
- **UI large** (`text-ui-lg`, base × 1.08, medium): emphasized lines and small panel titles.
- **UI body** (`text-ui`, base): body copy, button labels, list rows.
- **UI small** (`text-ui-sm`, base × 0.92) and **UI extra small** (`text-ui-xs`, base × 0.84): secondary text, metadata.
- **Chat** (`text-chat*`): transcript content, scaled from the same base.
- **Mono** (`font-mono`, `text-chat-code`): code, paths, diffs.
- **Weight:** 400 (`font-normal`, the default) for body, secondary text and metadata; 500 (`font-medium`) for button labels, titles, the selected item and the one emphasized figure. The display font keeps its single cut at 400.

**The Distinct-Steps Rule.** On a page with a title, groups and rows, each step down differs from its neighbour by colour or size, never by weight alone: page title in `font-display`; group label muted at 400 (`SETTINGS_SECTION_LABEL_CLASS_NAME`, `SIDEBAR_SECTION_LABEL_CLASS_NAME`); row title in `foreground` at 500; description and metadata muted at 400. A group label is never ink, and a row title is never 400 next to a 500 label. Why: when the group label and the row title share one colour, the label reads as one more row and the page goes flat. Doc only.

### Named Rules

**The Settings-Size Rule.** UI text follows the size the user chose in Settings: `text-ui` for body copy, `text-ui-sm`/`text-ui-xs` for secondary text, `text-ui-lg` for emphasized lines and small panel titles, `text-chat*` for transcript content, all from the `@theme` block of `apps/web/src/index.css` driven by `apps/web/src/hooks/useAppTypography.ts`. Inherit the UI font family. Never use fixed Tailwind sizes (`text-sm`, `text-xs`, `text-[11px]`) or the long `text-[length:var(--app-font-size-…)]` form; only dialog titles and large headings may use a fixed size. `apps/web/src/uiFontSize.test.ts` fails when one is added.

**The Two-Weight Rule.** UI text uses only 400 and 500; every label of the `Button` primitive (`components/ui/button.tsx`) is 500. Do not use `font-semibold`, `font-bold` or heavier. Why: emphasis comes from size and colour, as in Uniswap's two-weight scale, and a third weight gave agents a choice they made differently on every screen. `apps/web/src/uiTypeRules.test.ts` fails on a new heavy weight; legacy files are ratcheted there and may only go down.

**The Default-Tracking Rule.** Letter-spacing stays at the font's default. Only a large heading (20px and up) may tighten with `tracking-tight`, and a code set in `font-mono` (pairing codes, keycaps) may space out. Why: the system font already tracks each size, and hand-set tracking made one label read differently from its neighbours. `apps/web/src/uiTypeRules.test.ts` fails on `tracking-tighter`, `tracking-wide*` or an arbitrary `tracking-[…]` outside a `font-mono` line; legacy files are ratcheted.

## Copy

English UI strings live in `packages/shared/src/locales/en/`. `packages/shared/src/locales/enCopy.test.ts` checks the rules marked below; legacy strings are ratcheted per file and may only go down.

**The Sentence-Case Rule.** Labels, buttons, menu items, titles and toasts capitalize the first word and names only ("Create branch", "Open in GitHub"). Do not set labels in all caps (`uppercase`) except codes, file-type badges and hex values. Why: about 3,460 of 3,580 short labels already do, and mixed case makes a menu look assembled from parts. Escape: `desktop.json` (the native macOS menu bar and system dialogs) keeps Title Case to match the system's own items; product and OS names keep their capitals (the `PROPER_NOUNS` list in the test). Title Case is tested; `uppercase` is doc only.

**The No-Em-Dash Rule.** No em dash (—) in product copy; use a period, comma, colon or parentheses. Why: an em dash glues two thoughts that read better as two sentences, and agents overuse it. Tested; `chat.json` still holds 3.

**The Ellipsis Rule.** Write "…" as one character, never "...". It ends three kinds of string: a pending state ("Saving…"), an input placeholder ("Search models…"), and a menu item or button that opens a dialog or picker asking for more input before the action runs ("Rename…", "Move to…"). An item that acts at once or only asks to confirm takes none ("Delete", "Archive"). Why: the dots promise one more step, as on macOS. The character is tested; the menu-item use is doc only.

**The Toast Voice Rule.** A toast title is a short phrase with no final period ("Could not archive thread"); its description is one or two full sentences ending in a period, the last one saying what to do ("Check the chat."). No exclamation marks. Why: 246 of 272 titles and 91 of 95 descriptions already read this way. Doc only.

## Layout

- **Shell:** two floating cards, the sidebar (default 230px) and the right dock, with an 8px gap to the window edge and to the main column. A fresh right dock opens at 40% of the area right of the sidebar and never narrower than 360px, so the chat stays the wider column (about 457px of dock and 720px of chat at a 1440px window); below about 1200px it sits at the 360px minimum. Widths are defaults only; resizing, min/max limits and persisted widths are kept. Below 720px the sidebar becomes a drawer.
- **Spacing scale:** padding, margin and gap use only 4, 8, 12, 16 and 24px. Default inner padding is 12px; icon-to-label gap is 8px. A border-compensated `calc(--spacing(n)-1px)` counts as step n; 1–2px optical nudges that align a glyph are exempt.
- **Density:** controls are 28px (list rows, small controls; `--control-height-sm`) or 32px (main text buttons; `--control-height`). Smaller sizes (`xs`, `icon-xs`, chips) are opt-in for dense chrome only; larger sizes for hero actions only.
- **Scroll edges:** scrolling content fades at its edges over `--scroll-edge-fade-size` (24px) instead of drawing a line.
- **Truncation:** text that does not fit is cut at the end (`truncate` for one line, `line-clamp-N` for a bounded block) inside a bounded box; it never pushes the layout wider.
- **Loading:** the first load of content whose shape is known (a list, a panel, a preview) shows `Skeleton` blocks in that shape; a wait the user started shows `Spinner` (`components/ui/spinner.tsx`) on the control or row that started it; agent work in progress uses the `shimmer` text class.

### Named Rules

**The End-Truncation Rule.** Truncate at the end, never the start or middle. Why: every one of the 561 truncations in the app already cuts at the end, so lists scan from the first word. Escape: a file path keeps its file name whole and lets the folder part truncate, because the name is what tells files apart. Doc only.

**The Skeleton-or-Spinner Rule.** Use a skeleton where the layout is known before the data, and a spinner on the control where the user's own action is pending; never a page-level spinner over content the user already sees. Why: the skeleton keeps the layout still when data lands, and the spinner on the control answers "did my click register". Doc only.

**The No-Divider Rule.** Do not draw a line between stacked regions of a surface: under a pane or chat header, above a terminal strip, under a file list, above an action bar, between settings rows. Separate them with spacing and fill. The 1px ring around cards, inputs, menus, popovers and toasts stays. A stack that loses its lines keeps at least the padding it had with them; dropping a divider and shrinking the padding in the same change leaves rows with nothing to separate them.

## Elevation & Depth

The system is flat with tonal layering. Panels sit one tone above the canvas; floating surfaces add a soft ambient shadow. Buttons and cards carry no shadow.

**Shadow Vocabulary:**

- `--shadow-elevated` (light `0 12px 32px -12px rgb(0 0 0 / 0.16), 0 2px 6px -2px rgb(0 0 0 / 0.06)`; dark `0 16px 40px -12px rgb(0 0 0 / 0.6), 0 2px 8px -2px rgb(0 0 0 / 0.32)`): menus, popovers.
- `--shadow-dialog` (light `0 20px 44px -12px rgb(0 0 0 / 0.18), 0 2px 8px -2px rgb(0 0 0 / 0.06)`; dark `0 20px 50px -12px rgb(0 0 0 / 0.75), 0 2px 8px -2px rgb(0 0 0 / 0.36)`): dialogs and sheets.

### Named Rules

**The No-Button-Shadow Rule.** Depth for a control comes from a new variant, not from a shadow (`components/ui/button.tsx`).

## Shapes

Radii are concentric so nested surfaces line up: 8px menu items and compact buttons inside 14px menus, 10px default buttons (the `--radius` base), 8px icon buttons, 12px text fields, 16px cards, 22px dialogs, and a full pill (`--radius-cta`) for the primary text CTA only. Small icon rows and chips never use a full pill. Borders are a 1px ring in the border colour, used only around cards, inputs, menus, popovers and toasts.

### Named Rules

**The Radius-Scale Rule.** Every corner radius comes from the scale: Tailwind's `rounded-sm` to `rounded-4xl` (driven by `--radius`), the named roles (`--radius-input`, `--radius-menu`, `--radius-menu-item`, `--radius-card`, `--radius-dialog`, `--radius-cta`), or a `calc()` offset of one of them for a concentric inset (`calc(var(--radius-menu)-1px)`). Never hand-type a px or rem radius (`rounded-[14px]`). `apps/web/src/uiRadius.test.ts` fails when one is added; legacy files are ratcheted there and may only go down.

## Components

### Buttons

Three tiers, chosen by importance rather than taste (`components/ui/button.tsx`).

- **Solid (`variant="default"`):** the one primary action of a region. Accent fill, pill shape, white 500-weight label, 32px. Hover uses `--primary-hover`.
- **Tint (`variant="tint"`):** the second most important action. Accent text on a 12% accent fill, 18% on hover, 10px radius.
- **Neutral (`outline`, `secondary`, `ghost`):** everything else. Transparent or control fill, hover to `--color-background-elevated-secondary`.
- **Sizes:** `default` 32px for main text buttons, `sm` 28px for small ones. A glyph beside a label is 14px in `sm`, 16px in `default`.
- **States:** keyboard focus shows a 2px ring in `--color-border-focus`; disabled drops to 64% opacity; touch targets grow to 44px on coarse pointers. Risky or primary actions (Approve, Deny, Retry, Sign in) always keep a text label.

**The Keyboard-Focus Rule.** A button shows its focus ring only for keyboard focus (`focus-visible:`); rows and menu items show keyboard focus as their hover fill. Never put a ring or outline on plain `:focus`. Why: keyboard users must see where they are (WCAG 2.4.7), and a ring on `:focus` flashes on every mouse click. Text inputs keep their soft ring on any focus. `apps/web/src/uiTypeRules.test.ts` fails on `focus:ring*` or `focus:outline-*` (other than `-none`).

### Icons

**The One-Icon-Set Rule.** Icons come from Lucide (`lucide-react`, ISC licence) at its default 2px stroke, through the registry in `apps/web/src/lib/icons.tsx`; a component imports icons from `~/lib/icons` (or by stored name from `~/lib/namedIcons`), never from a library. Brand logos stay logos: `components/Icons.tsx` and `lib/brandIcons.tsx` (the registry re-exports the GitHub and MCP marks from there). Why: one set keeps one stroke and style, and the registry is the one place to swap a glyph (owner decision, 2026-12-12; stroke 2 chosen the same day over Lucide at 1.5). An icon chosen by a stored name (project and space icons, settings entries, file types, native menu items) goes through `lib/namedIcons.tsx`, which maps every name the app has ever stored to a Lucide glyph, or to a Simple Icons brand mark for a language or tool (file chips keep their language logos, owner decision 2026-12-12); never remove a key there, and `lib/namedIcons.test.ts` checks every stored name still draws. Direct react-icons imports outside the registry are legacy: `apps/web/src/uiTypeRules.test.ts` ratchets them, and the count may only go down.

### Icon buttons

A 28×28px hit box with a centred 16px icon and an 8px radius (`components/ui/icon-button.tsx`). Icon-only controls show their name and keyboard shortcut in the styled tooltip (`Search ⌘K`).

A shortcut shown anywhere (tooltip, menu, field hint, settings list) renders through `ShortcutKbd` (`components/ui/kbd.tsx`) from the keybinding label, so macOS shows `⌘F` and other platforms `Ctrl+F`. Never type a shortcut as words ("Cmd F", "Cmd+Enter") in a label, hint or description. Doc only.

### List rows and menus

List rows (`TreeRow`, sidebar rows, menu and command items) are 28px high with an 8px radius. Menus are 14px-radius panels with `--shadow-elevated`. Menus stay compact: variants of one action (handoff targets, copy variants, fork targets, hub moves) share one parent row that opens a submenu instead of each taking a top-level line. Imperative context menus get this from `children` on `ContextMenuItem` via `apps/web/src/lib/contextMenuGroup.ts` (a native submenu on desktop, a flyout in the browser); React menus use `MenuSub` from `apps/web/src/components/ui/menu.tsx`. A group with a single entry stays a plain row. The selected thread row keeps an accent bar on its leading edge.

### Inputs

32px fields with a 12px radius and the control fill. Focus uses the soft brand ring (`--focus-ring-soft`); only text fields get a glow.

### Cards, dialogs and sheets

Cards are 16px-radius panels with a 1px ring. Dialogs are 22px-radius panels with `--shadow-dialog`; one-time announcements reuse `AnnouncementSheet`. Open/close motion comes from `lib/disclosureMotion.ts`, including reduced motion.

### Composer

The prompt input of the chat column. It sits on the panel background so it lifts off the flat main column.

- **Empty landing.** One card directly under the heading "What are we building?", centred, at most 560px wide, with no logo above the heading, no project name in it and no grey tray. Inside a thread the composer keeps its place at the bottom and its tray.
- **Context row.** Under the landing card, centred: project, branch, "New worktree", "Don't save", in that order. The project and branch chips truncate first; the two toggles never shrink.
- **Toggle chips.** "New worktree" (worktree icon) and "Don't save" are chips with no checkbox box. They take the accent colour when on (`--primary` for the worktree, `--color-text-accent` for Don't save) and keep `aria-checked` or `aria-pressed`.
- **Two-ended action row.** Left: `+`, the model button, the permission button. Right: the mic and send, nothing else. Send is never pushed out of place.
- **Model button.** "6 Astra · Low": model name, a middle dot, the reasoning effort in `--color-text-foreground-secondary`. No effort bars and no reserved width; effort is changed in the model menu.
- **Permission button.** Neutral label with no chevron; only its shield carries the level's colour (`--runtime-full-access-accent` for "Unrestricted"). The short label matches the menu entry.
- **Plain `+` and mic.** No resting fill, a hover fill only. Send uses the `send` button variant (`--primary` fill, `--primary-foreground` icon); Stop replaces it in place at the same size.
- **Placeholder.** "Ask for a change, a review or an answer" in `--color-text-foreground-secondary` (4.5:1 in dark and light).
- **One row for controls.** A control never takes a row of its own; a bar holding a single control merges into the action row.
- **Long names truncate.** A long model or project name ends in "…" inside a bounded chip; it never widens the action row.
- **Overflow by priority.** When the composer is narrow, the least important tools go first (context meter, account name, "1M"), then `+` and the permission button move below the card; send never does. Measure the composer's own width, not the window.

### Chat transcript

Outcome first: each agent turn says whether it worked and what changed before the story of how. Built behind the dev-only `chat-outcome-first` switch (`apps/web/src/featureFlags.ts`); the current transcript stays the default until cut-over.

- **Outcome card.** A turn that changed files or ran checks opens with one card (`TurnOutcomeCard.tsx`): 16px radius, 1px ring, panel fill, 28px rows inside, no dividers between rows. Head: state icon, title in `text-ui-lg` medium, then total +/− (only with two or more files) and the turn's time in a fixed end slot. Then up to five file rows (`EditedFileRow` `plain`) and "N more files", then the check chips with Undo and Review at the row's end.
- **State colour lives in the icon.** Green check: every check passed. Red octagon and "Checks failed": any check failed. Orange triangle with a "Not checked" chip: files changed and no check ran. Red octagon "Stopped: <reason>": the provider ended the turn, kept apart from a failed command. Orange triangle "Stopped by you". Never a grey state icon.
- **A check is named, not guessed.** A command counts as a check only when the classifier in `turnOutcome.logic.ts` recognises a test, lint, typecheck, check or build run (repo scripts included); its exit code decides pass or fail.
- **Answer-only turns get no card.** The answer stands alone, with the steps fold under it.
- **Steps fold at the turn's end.** "How it got there · N steps" closes a settled turn; a running turn shows "Steps so far · N steps". Tool runs inside read as nouns: "3 edits in 2 files · 1 command · 3 files read". Open and close with `DisclosureRegion`.
- **Running row.** One card row of fixed height (40px): what the agent is doing now ("Running `bun run lint`", "Editing", "Reading", or "Thinking") and the turn timer in a fixed right slot, so nothing below it moves while it counts.
- **Density.** Settings › Chats › Work detail: Compact (default; steps behind the fold), Thinking (reasoning shown, tool runs grouped), Full (every step on its own row). It is never changed from the chat screen.
- **Prompt.** The user's prompt sits on the column's left edge in `--muted-foreground`, no bubble, clamped at 6 lines with Show more whenever the clamp cuts. Chat text keeps its sizes, line heights and weights.
- **Header slots.** The diff badge and the labelled git button keep one 112px width each (`w-28`); counts of 1,000 or more shorten to "1.2k" (`lib/formatShortCount.ts`). Commit and Push stay in place, disabled, while a turn runs: tooltip "Wait for the agent to finish", a press shows "The agent is still working" with Stop.

### Settings pages

Built from `components/settings/SettingsPanelPrimitives.tsx` and the classes in `apps/web/src/settingsPanelStyles.ts`. A page does not restyle a row, a label or a card locally; a change goes into those two files so every page moves together.

- **Page head.** The page title in `font-display`. Explanations live in each group's short hint, not in a page-wide description under the title (owner decision, 2026-12-12). No breadcrumb: the settings sidebar already shows where the user is. A breadcrumb is allowed only for a page one level deeper than the sidebar lists (an agent's detail page).
- **Group label.** `SETTINGS_SECTION_LABEL_CLASS_NAME`: `text-ui`, 400, muted, above its card. Never ink or 500 (the Distinct-Steps Rule).
- **Row.** `SettingsRow`: 12px left and right, `--app-density-settings-row-padding-y` (10px at Regular) top and bottom, title `text-ui` 500 in `foreground`, description `text-ui` muted under it, the control at the right edge and vertically centred. Rows never get shorter than this in a mock or a page; a denser screen comes from the user's Density setting (`lib/appDensity.ts`), not from picking smaller tokens.
- **Controls in a row.** `default` size (32px). Every control in one card shares that height and the card's right edge, and selects in one card share one width. A segmented control is used for two to four short, mutually exclusive values; on one page either every segmented control shows icons or none does.
- **Same value, same control.** A kind of value is edited the same way on every page: a font is picked from a select, a size with the stepper, a shortcut with `ShortcutKbd` and the recorder. A free text field is only for values with no fixed list (a path, a command).
- **Sidebar.** Entry labels in `foreground`, icons muted, the selected entry on the hover fill. Once the list holds more than seven entries it keeps its group labels; blank gaps alone do not say why entries belong together. A count badge names what it counts in its tooltip and uses the warning colour only for items that need the user's action.
- **Names.** Pages, groups and settings use the word a user would type into search: "Appearance", "Notifications", "Keyboard shortcuts", "Theme", not a coined word ("Look", "Space"). SpaceVibe's own voice belongs in descriptions and messages, not in navigation nouns. Renaming a page or a setting is an owner decision, and settings search keeps finding the old name.

### Signature: the floating shell

The sidebar and right dock are the only two cards in the frame: 16px radius, 1px ring, panel background, content clipped to the radius, 8px from the window edge. The sidebar header shows the logo only.

## Redesigning a screen

These rules apply to every mock and rebuild of an existing surface. They exist because a mock can use only allowed tokens and still look worse than the screen it replaces.

**The Beat-the-Before Rule.** A redesign must be better than the current screen, not only different from it. Before drawing, write down what the Before capture gets right (text steps, row height, control size, names, group labels, selected state) and keep each one unless the After fixes a named problem with it; say which problem in the mock's notes. Judge Before and After side by side at the same window size, theme, text size and data. An After that is denser, flatter, dimmer or harder to scan than the Before loses, however new it looks. Every control, action and status of the Before survives in the After or its removal is an owner decision; merging two controls that do different things (hide from the picker, turn off) counts as a removal. Escape: the owner approves the loss for a named gain. Doc only; for mocks, `mock-gate.mjs` is the machine check.

**The Role-Not-Smallest Rule.** A token from the scale is allowed, not automatically right. Pick each value by the role the element plays, from the anatomy in this file (card padding 12px, settings row padding, 32px controls where a row has room, 28px only in dense chrome), never the smallest token that fits. Why: 4px card padding and 28px controls pass every token lint and still read cramped. Doc only.

**The Keep-Wayfinding Rule.** Do not remove what tells the user where they are and what a group is: group labels, the page title, the selected state, an icon's tooltip, a status line that says what a setting is doing now ("Off · Idle"). Do not add a second signal for the same thing either (a breadcrumb beside a sidebar that already shows the page). Why: a cleaner-looking page that hides location makes every visit slower. Doc only.

**The Readable-Contrast Rule.** Text the user reads to act (entry labels, row titles, control values) stays in `foreground`; muted colour is for descriptions, group labels, metadata and placeholders only. Do not dim a whole list or an idle control to make the screen look calmer. Why: muted text everywhere leaves no difference between "read this" and "ignore this". Doc only.

## Do's and Don'ts

### Do:

- **Do** use `text-ui`, `text-ui-sm`, `text-ui-xs`, `text-ui-lg` and `text-chat*` for every UI text size.
- **Do** keep controls at 28px or 32px and icons at 16px (clickable alone), 14px (beside text) or 20px (logos).
- **Do** use only 4, 8, 12, 16 and 24px for padding, margin and gap.
- **Do** pick a button tier by importance: one solid per region, tint for the second action, neutral for the rest.
- **Do** separate regions with spacing and fill, and lift inner surfaces with the panel background.
- **Do** reuse the primitives in `apps/web/src/components/ui/` and extend them with a variant before writing a new one.
- **Do** scale a borrowed emphasis pattern to the region it lands in; diff figures stay at the neighbouring text size, set apart by colour.
- **Do** make each step of a page (title, group label, row title, description) differ by colour or size.
- **Do** build settings pages from `SettingsPanelPrimitives.tsx` and keep its row padding, 500 row titles and 32px controls.
- **Do** list what the Before screen gets right before redesigning it, and compare Before and After at the same size, theme and data.
- **Do** render shortcuts with `ShortcutKbd`.

### Don't:

- **Don't** draw a divider between stacked regions of a surface.
- **Don't** put a bordered card inside another bordered card.
- **Don't** fill a large area with the accent; it is for the primary action, selection and focus.
- **Don't** use fixed text sizes (`text-sm`, `text-xs`, `text-[11px]`) outside dialog titles and large headings.
- **Don't** hand-type a corner radius (`rounded-[14px]`); use the radius scale.
- **Don't** add shadows to buttons or cards, or a full-pill radius to icon rows and chips.
- **Don't** use Tailwind `group-has-*`, `peer-has-*` or `has-*` stacked with `*:`/`**:`.
- **Don't** hard-code hex colours in components; read the theme's colour roles.
- **Don't** use `font-semibold` or `font-bold`, or add letter-spacing to small text.
- **Don't** write an em dash, "...", or Title Case labels in product copy.
- **Don't** put a ring or outline on plain `:focus`; use `focus-visible:`.
- **Don't** import an icon library outside the registry or add a second one; add a Lucide icon to `lib/icons.tsx`, or a named one to `lib/namedIcons.tsx`.
- **Don't** pick the smallest token to fit more on screen; density is the user's setting.
- **Don't** drop a divider and shrink the padding in the same change.
- **Don't** remove group labels, status lines or the selected state, or add a breadcrumb beside a sidebar that already shows the page.
- **Don't** rename a page or setting to a coined word; use the word users search for.
- **Don't** mute entry labels, row titles or control values.
- **Don't** type a shortcut as words ("Cmd F").

## Inferred, not decided

Measured from current usage and adopted where one usage dominated; the owner has not confirmed these (2026-12-12). Change or drop a line by owner decision.

- Default-Tracking Rule: 0 for UI text, `tracking-tight` for headings of 20px and up, spaced-out `font-mono` codes.
- Sentence-Case Rule, including the Title Case escape for `desktop.json` and the no-`uppercase` line.
- Toast Voice Rule, and the three uses of "…" in the Ellipsis Rule.
- End-Truncation Rule, including the file-path escape.
- Skeleton-or-Spinner Rule and the `shimmer` class for agent work.
- Distinct-Steps Rule, the Settings pages section (seven-entry threshold for group labels, one width for selects in a card, icons all or none on segmented controls, the badge line, the naming line), the shortcut line under Icon buttons, the padding clause of the No-Divider Rule, and the four rules under Redesigning a screen: taken from the shipped settings code and from what a 2026-12-12 settings mock lost against it.
