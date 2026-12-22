---
name: SpaceVibe
description: A multi-provider coding-agent workspace; quiet neutral chrome that lets the agents' work lead.
colors:
  spacevibe-pink: "#e34998"
  spacevibe-pink-deep: "#c42878"
  canvas-dark: "#131315"
  panel-dark: "#1b1b1d"
  control-dark: "#242427"
  ink-dark: "#fcfcfc"
  canvas-light: "#f9f9fb"
  surface-light: "#ffffff"
  control-light: "#f2f2f5"
  ink-light: "#0d0d0d"
  diff-added: "#00a240"
  diff-removed: "#e02e2a"
  beta-blue: "#2e7ff2"
typography:
  display:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, system-ui, sans-serif"
    fontWeight: 500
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

Scope: the web app (`apps/web`, also shown inside the desktop app). This file records the visual system the app already ships (the "SpaceVibe Preset A Tuned" theme and the Wave 2 base kit); it describes the incumbent design for refinement, not a redesign brief. [9. Approved direction](#9-approved-direction-workspace-redesign) is the one exception: owner-approved parts of the workspace redesign that are not built yet. The source of truth for values is the code: `apps/web/src/index.css` (`@theme` and `:root`), `apps/web/src/theme/theme.logic.ts` and `theme.seed.generated.ts`, and the primitives in `apps/web/src/components/ui/`. When code and this file disagree, fix this file in the same commit. Users can change theme, accent, fonts and text size in Settings; every rule here is written against tokens so it holds for any theme, with SpaceVibe's own preset as the reference values. Engineering rules for UI work (authorization, reuse, tests) stay in [AGENTS.md](AGENTS.md).

## Do / Don't

Read this first. Each row points to the rule that explains it in full. "Check" names the test that fails when the rule is broken; "doc only" means nothing checks it by machine. Rows marked **inferred** come from current usage, not an owner decision (see [Inferred, not decided](#inferred-not-decided)).

| When                          | Do                                                                                                       | Don't                                                                            | Why                                                                                                               | Check                                       |
| ----------------------------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| Setting a UI text size        | Use `text-ui`, `text-ui-sm`, `text-ui-xs`, `text-ui-lg`, `text-chat*`                                    | Use `text-sm`, `text-xs`, `text-[11px]` outside dialog titles and large headings | Text follows the size the user picked in Settings (Settings-Size Rule)                                            | `uiFontSize.test.ts`                        |
| Emphasizing text              | Use 400 for body and metadata, 500 for labels, titles and the selected item                              | Use `font-semibold`, `font-bold` or heavier                                      | A third weight was used differently on every screen (Two-Weight Rule)                                             | `uiTypeRules.test.ts`                       |
| Setting letter-spacing        | Keep the font default; `tracking-tight` on 20px+ headings; space out `font-mono` codes only              | Add tracking to small text                                                       | The system font already tracks each size (Default-Tracking Rule), **inferred**                                    | `uiTypeRules.test.ts`                       |
| Stepping down a page          | Make title, group label, row title and description differ by colour or size                              | Separate steps by weight alone, or set a group label in ink                      | The label reads as one more row and the page goes flat (Distinct-Steps Rule), **inferred**                        | doc only                                    |
| Sizing a control or icon      | Controls 28px or 32px; icons 16px alone, 14px beside text, 20px for logos                                | Pick another size outside dense chrome or hero actions                           | One density scale; density is the user's setting                                                                  | doc only                                    |
| Adding padding, margin or gap | Use 4, 8, 12, 16 or 24px                                                                                 | Use another value                                                                | One spacing scale                                                                                                 | doc only                                    |
| Choosing a token              | Pick by the element's role (card padding 12px, 32px controls where a row has room)                       | Pick the smallest token that fits                                                | 4px padding and 28px controls pass every lint and still read cramped (Role-Not-Smallest Rule), **inferred**       | doc only                                    |
| Choosing a button             | One solid per region, tint for the second action, neutral for the rest                                   | Pick a tier by taste                                                             | Tiers follow importance                                                                                           | doc only                                    |
| Using the accent              | Mark the primary action, the selection and focus                                                         | Fill a panel, header, banner or large area                                       | The accent is a signal (Signal-Only Accent Rule)                                                                  | doc only                                    |
| Colouring a component         | Read colour roles (`bg-primary`, `text-muted-foreground`, `--status-*`)                                  | Hard-code hex                                                                    | Theme and accent replace the palette at runtime (Token-Not-Hex Rule)                                              | `uiColor.test.ts`                           |
| Separating stacked regions    | Use spacing and fill; lift inner surfaces with the panel background                                      | Draw a divider, or drop a divider and shrink the padding in the same change      | Rows end up with nothing to separate them (No-Divider Rule)                                                       | doc only                                    |
| Nesting surfaces              | Keep one bordered layer                                                                                  | Put a bordered card inside another bordered card                                 | Only the sidebar and right dock are cards in the frame                                                            | doc only                                    |
| Adding depth                  | Add a variant or use the panel tone                                                                      | Put a shadow on a button or card                                                 | The system is flat with tonal layering (No-Button-Shadow Rule)                                                    | doc only                                    |
| Rounding a corner             | Use the radius scale and named roles                                                                     | Hand-type `rounded-[14px]`, or put a full pill on icon rows and chips            | Concentric radii line up (Radius-Scale Rule)                                                                      | `uiRadius.test.ts`                          |
| Showing focus                 | Use `focus-visible:` for rings and outlines                                                              | Put a ring or outline on plain `:focus`                                          | Keyboard users must see focus (WCAG 2.4.7); `:focus` flashes on every click (Keyboard-Focus Rule)                 | `uiTypeRules.test.ts`                       |
| Adding an icon                | Import from `~/lib/icons` or `~/lib/namedIcons`; add new Lucide glyphs there                             | Import an icon library anywhere else or add a second set                         | One stroke, one place to swap a glyph (One-Icon-Set Rule)                                                         | `uiTypeRules.test.ts`, `namedIcons.test.ts` |
| Showing a shortcut            | Render it with `ShortcutKbd`                                                                             | Type it as words ("Cmd F", "Cmd+Enter")                                          | Each platform shows its own keys                                                                                  | doc only                                    |
| Writing product copy          | Sentence case, "…" as one character, a period or comma instead of a dash                                 | Title Case labels, "...", an em dash                                             | See [6. Copy](#6-copy)                                                                                            | `enCopy.test.ts`                            |
| Writing a `:has()` selector   | Use a descendant subject (`[&:has(x)_input]:`), a CSS variable or a named variant                        | Use `group-has-*`, `peer-has-*`, or `has-*` stacked with `*:`/`**:`              | Chrome restyles the whole document when rows mount                                                                | `hasSelectorVariants.test.ts`               |
| Building a control or surface | Reuse `apps/web/src/components/ui/`; extend it with a variant                                            | Write a new one when one almost fits                                             | One look per role ([AGENTS.md](AGENTS.md))                                                                        | doc only                                    |
| Building a settings page      | Use `SettingsPanelPrimitives.tsx`; keep its row padding, 500 row titles and 32px controls                | Restyle a row, label or card locally                                             | Every page moves together                                                                                         | doc only                                    |
| Borrowing an emphasis pattern | Scale it to the region it lands in; diff figures stay at the neighbouring text size, set apart by colour | Enlarge a figure in a small region                                               | A large figure overwhelms a small header                                                                          | doc only                                    |
| Redesigning a screen          | List what the Before gets right; compare Before and After at the same size, theme and data               | Ship an After that is denser, flatter, dimmer or drops a control                 | See [7. Redesigning a screen](#7-redesigning-a-screen)                                                            | `mock-gate.mjs` (mocks)                     |
| Capping a list's height       | Give fixed-height rows and labels in a `flex-col` scroll box `shrink-0`; test it with more rows than fit | Rely on a short fixture or mock                                                  | Flexbox squashes 28px rows to one text line once the list overflows (Overflowing-List Rule)                       | `test/listOverflow.ts` (per list)           |
| Building from a mock          | Compare the build with the mock at real data, piece by piece; list every added or dropped element        | Ship rows, icons or controls the mock does not draw without the owner's OK       | A build can pass its tests and still drift from the approved mock (Build-Matches-Mock Rule)                       | doc only                                    |
| Showing location              | Keep group labels, status lines and the selected state                                                   | Add a breadcrumb beside a sidebar that already shows the page                    | Hidden location slows every visit (Keep-Wayfinding Rule), **inferred**                                            | doc only                                    |
| Colouring readable text       | Keep entry labels, row titles and control values in `foreground`                                         | Mute them to make the screen look calmer                                         | Muted everywhere means no difference between "read this" and "ignore this" (Readable-Contrast Rule), **inferred** | doc only                                    |
| Naming a page or setting      | Use the word a user searches for ("Appearance", "Theme")                                                 | Coin a word ("Look", "Space")                                                    | Search and wayfinding need the common word                                                                        | doc only                                    |

## 1. Visual Theme & Atmosphere

**Creative North Star: "Spore Floating"**

SpaceVibe is a tool people keep open all day while several agents work at once. The chrome stays quiet so the agents' output, diffs and status lead. The window is a neutral field; the sidebar and the right dock float on it as two cards, and the main column sits directly on the window background. Nothing else is boxed.

The mood is calm, precise and lightly decorated. Most of every screen (about 88% in the reference measurements) is neutral surface. The accent appears on well under 1% of a page: the one primary action of a region, the selected item, and focus. Regions separate by spacing and fill, not by lines. Type is small and dense (13px base) and always follows the size the user chose in Settings.

**Key Characteristics:**

- Neutral surfaces first; accent is a signal, never a fill for large areas.
- Two floating cards (sidebar, right dock) on a flat window; the main column is not a card.
- No divider lines between stacked regions; 1px rings stay only around cards, inputs, menus, popovers and toasts.
- Two control heights (28px, 32px), three icon sizes (16, 14, 20px), one spacing scale (4/8/12/16/24px), two font weights (400, 500).
- Concentric radii: in the dark SpaceVibe preset 8px controls and rows, 12px menus, popovers and toasts, 16px cards, composer and dialogs; the light theme and other theme packs keep 8px items inside 14px menus, 12px fields, 16px cards and 22px dialogs. Only the primary text CTA is a pill.

## 2. Color Palette & Roles

A near-monochrome palette with a single pink accent that follows the user's chosen accent at runtime.

**The Graphite Rule.** Surface, fill and line greys carry one faint cool hue, OKLCH hue 286 at chroma 0.006 or less, so they still read as neutral grey but are not flat pure grey. Text greys (ink, muted) stay pure. Never tint a grey toward yellow, orange or brown: even a faint warm tint reads as a brown cast (owner, 2026-12-17).

### Primary Foundation

| Name     | Light                | Dark                                                               | Role                                                                                                                                                                |
| -------- | -------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Canvas   | #f9f9fb              | #131315                                                            | Window background and the main column                                                                                                                               |
| Panel    | #ffffff              | #1b1b1d                                                            | The floating cards (sidebar, right dock), menus, popovers, dialogs, and inner surfaces that must lift off the flat main column (composer, summary and notice cards) |
| Control  | #f2f2f5              | #242427                                                            | Neutral button and input fills                                                                                                                                      |
| Hairline | `--border`, 5% black | `--border`, about 10% white (#262629 in the dark SpaceVibe preset) | Rings around cards, inputs, menus, popovers and toasts; `--app-surface-divider` is 60% of it for the vertical pane splits inside a route                            |

### Accent & Interactive

- **SpaceVibe Pink** (#e34998, dark theme) and **SpaceVibe Pink Deep** (#c42878, light theme): the accent. Used for the one primary action of a region, the tint tier (`--primary-tint*`, accent text on a 12% accent fill), and focus. Text on the solid accent follows the On-Fill Text Rule below; accent text on the tint fill is kept at AA by the clamp in `--primary-tint-foreground`.

### Workspace roles

Role tokens for the workspace chrome. In the dark SpaceVibe preset they take the values below (`WORKSPACE_REDESIGN_DARK_TONES` in `apps/web/src/theme/theme.logic.ts`, applied by `buildThemeCssVariables`; `useTheme` also sets `[data-workspace-tokens="on"]` for the radius scale in Shapes). Other theme packs and the light theme keep their own tones, except the terminal tone, which the light SpaceVibe preset sets too; the other light values are approved but not built (see [9. Approved direction](#9-approved-direction-workspace-redesign)). Window, Card and Field keep the Canvas, Panel and Control values above.

| Role                                                                     | Dark (SpaceVibe preset)                                                | Replaces                                  |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------- | ----------------------------------------- |
| Row hover (`--row-hover`)                                                | #222225                                                                | The current hover fill                    |
| Open item (`--open-item`): open thread row, open page's icon, active tab | #38383c                                                                | The accent bar on the selected thread row |
| Ring (`--border`)                                                        | #262629                                                                | The hairline                              |
| Muted text (`muted-foreground`)                                          | #939393                                                                | The neutral-500 mix                       |
| Terminal (`--terminal-surface`): the terminal strip                      | #171719 (light preset #f1f1f3; other packs mix 3% ink into the window) | New                                       |
| Thread status (`--thread-status-needs-you`, `-working`, `-done`)         | Needs you #fe9a00, working #2b7fff, done and unread #00bc7d            | New; PR state keeps `--status-*`          |

Hover is fainter than the open item so the open thread stays the brightest row while another row is hovered. The thread status tokens are set once in `apps/web/src/index.css` for every theme; the darker light set is not built yet. Tailwind reads each role as `bg-row-hover`, `bg-open-item` and so on, and each defaults to the fill that plays the role elsewhere.

### Typography & Text Hierarchy

- **Ink** (#0d0d0d light / #fcfcfc dark): body text.
- **Secondary:** `muted-foreground`, a neutral-500 mix (#939393 in the dark SpaceVibe preset, at least 4.5:1 on the open item).
- **Tertiary:** `--color-text-foreground-tertiary`.

### Functional States

| Role         | Value                                                                                          | Use                                                                            |
| ------------ | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Diff Added   | #00a240                                                                                        | Diff figures and decorations, coloured only, never enlarged                    |
| Diff Removed | #e02e2a                                                                                        | Diff figures and decorations, coloured only, never enlarged                    |
| Status tints | `--status-success`, `--status-failure`, `--status-open`, `--status-merged`, `--status-neutral` | The one source of colour for PR state glyphs, check glyphs and the checks ring |
| On-fill ink  | `--destructive-foreground`, `--success-foreground`, `--warning-foreground`                     | Ink on a solid fill only; text on a tint uses the role token itself            |
| Beta Blue    | #2e7ff2, with `--beta-gradient`                                                                | The Beta brand pill and update pill only                                       |

### Named Rules

**The Signal-Only Accent Rule.** Accent marks one primary action per region, the current selection and focus. It never fills a panel, header, banner or large background. One exception: the Usage page's weekday-by-hour grid tints its cells with the accent (owner, 2026-12-22).

**The Neutral Switch Rule.** A switch's on state is a neutral grey track (the foreground at 60% over the control fill, about #a6a6a6 in dark and #696969 in light) with a white thumb; off is the faint track (the foreground at 20%) with a 1px line. Never the accent, in settings, menus and the composer alike. Why: a settings page with a dozen switches on reads as a wall of pink, against the Signal-Only Accent Rule. Source: owner, 2026-12-12; the dark value follows the approved Settings screens, the light one is derived. `apps/web/src/components/ui/switch.test.ts` fails when a checked class names the accent.

**The On-Fill Text Rule.** Text and icons on the solid accent fill (solid button, send) are white on SpaceVibe's own pink, in dark (3.7:1) as in light. Why: the label is a short 500-weight word on a 32px fill, and Uniswap ships the same pairing. A user-picked accent goes through the AA clamp in `pickReadablePrimaryForeground` (`apps/web/src/theme/theme.logic.ts`), which switches to dark ink below 4.5:1, because the app cannot vet a colour it has never seen. `apps/web/src/theme/theme.logic.test.ts` pins both.

**The Token-Not-Hex Rule.** Components read colour roles (`bg-primary`, `text-muted-foreground`, `--status-*`), never a hex or `rgb()` value, because the user's theme and accent replace the reference palette at runtime. A new value is a token in `apps/web/src/theme/`, so a palette change lands once and reaches every element. `apps/web/src/uiColor.test.ts` fails when a file outside `theme/` adds a colour value; legacy files are ratcheted there and may only go down, and only a colour the theme must not change (a brand or file-type mark, a user-picked colour) may raise a count. The same test fails when the preset values quoted in this file (front matter, Workspace roles) drift from the theme code.

**The No-Name-Clash Rule.** A colour token never shares its name with a text-size token. Why: Tailwind builds `text-<name>` from both `--color-*` and `--text-*`, so one class sets both the size and the colour; in the 2026-12-13 mocks a colour named `control` next to a `control` type style turned every neutral button label the colour of its own fill. No clash exists in `apps/web/src/index.css` today. Doc only.

## 3. Typography Rules

**UI font:** the theme's UI family, falling back to the platform system stack (-apple-system, Segoe UI, system-ui). **Display font:** `--font-display` is the UI family at weight 500 (owner, 2026-12-17: Cal Sans removed from the app and the landing page). No display face is loaded. **Mono:** the theme's code family, falling back to JetBrains Mono.

Every UI size derives from the base the user picks in Settings (default 13px) through `getAppTypographyScale` (`apps/web/src/lib/appTypography.ts`) and is applied with the `text-ui*` and `text-chat*` utilities. Line heights are Tailwind defaults. No new text size or line-height rule is added without a decision.

### Hierarchy & Weights

| Use                                  | Token                         | Size                                         | Weight          |
| ------------------------------------ | ----------------------------- | -------------------------------------------- | --------------- |
| Dialog titles and large headings     | `font-display`                | Fixed; the one place a fixed size is allowed | 500             |
| Emphasized lines, small panel titles | `text-ui-lg`                  | Base × 1.08                                  | 500             |
| Body copy, button labels, list rows  | `text-ui`                     | Base (13px default)                          | 400; labels 500 |
| Secondary text, metadata             | `text-ui-sm` / `text-ui-xs`   | Base × 0.92 / × 0.84                         | 400             |
| Transcript content                   | `text-chat*`                  | Scaled from the same base                    | Chat defaults   |
| Code, paths, diffs                   | `font-mono`, `text-chat-code` | Scaled from the same base                    | 400             |

Weight 400 (`font-normal`, the default) is for body, secondary text and metadata; 500 (`font-medium`) is for button labels, titles, the selected item and the one emphasized figure.

### Named Rules

**The Settings-Size Rule.** UI text follows the size the user chose in Settings: `text-ui` for body copy, `text-ui-sm`/`text-ui-xs` for secondary text, `text-ui-lg` for emphasized lines and small panel titles, `text-chat*` for transcript content, all from the `@theme` block of `apps/web/src/index.css` driven by `apps/web/src/hooks/useAppTypography.ts`. Inherit the UI font family. Never use fixed Tailwind sizes (`text-sm`, `text-xs`, `text-[11px]`) or the long `text-[length:var(--app-font-size-…)]` form; only dialog titles and large headings may use a fixed size. `apps/web/src/uiFontSize.test.ts` fails when one is added.

**The Two-Weight Rule.** UI text uses only 400 and 500; every label of the `Button` primitive (`components/ui/button.tsx`) is 500. Do not use `font-semibold`, `font-bold` or heavier. Why: emphasis comes from size and colour, as in Uniswap's two-weight scale, and a third weight gave agents a choice they made differently on every screen. `apps/web/src/uiTypeRules.test.ts` fails on a new heavy weight; legacy files are ratcheted there and may only go down.

**The Default-Tracking Rule.** Letter-spacing stays at the font's default. Only a large heading (20px and up) may tighten with `tracking-tight`, and a code set in `font-mono` (pairing codes, keycaps) may space out. Why: the system font already tracks each size, and hand-set tracking made one label read differently from its neighbours. `apps/web/src/uiTypeRules.test.ts` fails on `tracking-tighter`, `tracking-wide*` or an arbitrary `tracking-[…]` outside a `font-mono` line; legacy files are ratcheted.

**The Distinct-Steps Rule.** On a page with a title, groups and rows, each step down differs from its neighbour by colour or size, never by weight alone: page title in `font-display`; group label muted at 400 (`SETTINGS_SECTION_LABEL_CLASS_NAME`, `SIDEBAR_SECTION_LABEL_CLASS_NAME`); row title in `foreground` at 500; description and metadata muted at 400. A group label is never ink, and a row title is never 400 next to a 500 label. Why: when the group label and the row title share one colour, the label reads as one more row and the page goes flat. Doc only.

## 4. Component Stylings

### Shapes

Radii are concentric so nested surfaces line up, and a full pill (`--radius-cta`) is for the primary text CTA only. Small icon rows and chips never use a full pill.

The dark SpaceVibe preset uses the 8/12/16 scale: `[data-workspace-tokens="on"]` in `apps/web/src/index.css` moves the Tailwind steps (`rounded-lg` 8px, `rounded-xl` 12px, `rounded-2xl` to `rounded-4xl` 16px) and the named roles (`--radius-input`, `--radius-menu`, `--radius-toast`, `--radius-dialog`, `--composer-radius`); `rounded-sm` (6px) and `rounded-md` (8px) keep their values.

| Radius | Roles (dark SpaceVibe preset)                                       | Light theme and other packs                                        |
| ------ | ------------------------------------------------------------------- | ------------------------------------------------------------------ |
| 8px    | Buttons, fields, rows, chips, tabs, tooltips, icon buttons, send    | 10px default buttons, 12px fields, 8px icon buttons and menu items |
| 12px   | Menus, popovers, toasts                                             | 14px menus                                                         |
| 16px   | Sidebar card, right panel card, composer, dialogs, the outcome card | 16px cards; 22px dialogs                                           |
| Pill   | The solid primary button (the composer's send is an 8px square)     | Same                                                               |

The light theme takes the same scale once its values land (approved, D56; see section 9). Borders are a 1px ring in the border colour, used only around cards, inputs, menus, popovers and toasts.

**The Radius-Scale Rule.** Every corner radius comes from the scale: Tailwind's `rounded-sm` to `rounded-4xl` (driven by `--radius`), the named roles (`--radius-input`, `--radius-menu`, `--radius-menu-item`, `--radius-card`, `--radius-dialog`, `--radius-cta`), or a `calc()` offset of one of them for a concentric inset (`calc(var(--radius-menu)-1px)`). Never hand-type a px or rem radius (`rounded-[14px]`). `apps/web/src/uiRadius.test.ts` fails when one is added; legacy files are ratcheted there and may only go down.

### Elevation & Depth

The system is flat with tonal layering. Panels sit one tone above the canvas; floating surfaces add a soft ambient shadow. Buttons and cards carry no shadow.

| Token               | Light                                                                   | Dark                                                                    | Use                               |
| ------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------- | --------------------------------- |
| `--shadow-elevated` | `0 12px 32px -12px rgb(0 0 0 / 0.16), 0 2px 6px -2px rgb(0 0 0 / 0.06)` | `0 16px 40px -12px rgb(0 0 0 / 0.6), 0 2px 8px -2px rgb(0 0 0 / 0.32)`  | Menus, popovers, tooltips, toasts |
| `--shadow-dialog`   | `0 20px 44px -12px rgb(0 0 0 / 0.18), 0 2px 8px -2px rgb(0 0 0 / 0.06)` | `0 20px 50px -12px rgb(0 0 0 / 0.75), 0 2px 8px -2px rgb(0 0 0 / 0.36)` | Dialogs and sheets                |

**The No-Button-Shadow Rule.** Depth for a control comes from a new variant, not from a shadow (`components/ui/button.tsx`).

### Buttons

Three tiers, chosen by importance rather than taste (`components/ui/button.tsx`).

- **Solid (`variant="default"`):** the one primary action of a region. Accent fill, pill shape, white 500-weight label, 32px. Hover uses `--primary-hover`.
- **Tint (`variant="tint"`):** the second most important action. Accent text on a 12% accent fill, 18% on hover, 10px radius (8px in the dark SpaceVibe preset).
- **Neutral (`outline`, `secondary`, `ghost`):** everything else. Transparent or control fill, hover to `--color-background-elevated-secondary`.
- **Sizes:** `default` 32px for main text buttons, `sm` 28px for small ones. A glyph beside a label is 14px in `sm`, 16px in `default`.
- **States:** keyboard focus shows a 2px ring in `--color-border-focus`; disabled drops to 64% opacity; touch targets grow to 44px on coarse pointers. Risky or primary actions (Approve, Deny, Retry, Sign in) always keep a text label.

**The Keyboard-Focus Rule.** A button shows its focus ring only for keyboard focus (`focus-visible:`); rows and menu items show keyboard focus as their hover fill. Never put a ring or outline on plain `:focus`. Why: keyboard users must see where they are (WCAG 2.4.7), and a ring on `:focus` flashes on every mouse click. Text inputs keep their soft ring on any focus. `apps/web/src/uiTypeRules.test.ts` fails on `focus:ring*` or `focus:outline-*` (other than `-none`).

### Icons

**The One-Icon-Set Rule.** Icons come from Lucide (`lucide-react`, ISC licence) at its default 2px stroke, through the registry in `apps/web/src/lib/icons.tsx`; a component imports icons from `~/lib/icons` (or by stored name from `~/lib/namedIcons`), never from a library. Brand logos stay logos: `components/Icons.tsx` and `lib/brandIcons.tsx` (the registry re-exports the GitHub and MCP marks from there). Why: one set keeps one stroke and style, and the registry is the one place to swap a glyph (owner decision, 2026-12-12; stroke 2 chosen the same day over Lucide at 1.5). An icon chosen by a stored name (project and space icons, settings entries, file types, native menu items) goes through `lib/namedIcons.tsx`, which maps every name the app has ever stored to a Lucide glyph, or to a Simple Icons brand mark for a language or tool (file chips keep their language logos, owner decision 2026-12-12); never remove a key there, and `lib/namedIcons.test.ts` checks every stored name still draws. `apps/web/src/uiTypeRules.test.ts` fails on an icon library imported anywhere else.

### Icon buttons

A 28×28px hit box with a centred 16px icon and an 8px radius (`components/ui/icon-button.tsx`). Icon-only controls show their name and keyboard shortcut in the styled tooltip (`Search ⌘K`).

A shortcut shown anywhere (tooltip, menu, field hint, settings list) renders through `ShortcutKbd` (`components/ui/kbd.tsx`) from the keybinding label, so macOS shows `⌘F` and other platforms `Ctrl+F`. A tooltip with a shortcut uses `ShortcutTooltip` (`components/ui/shortcut-tooltip.tsx`): the name, then the capsule, never `Name (⌘F)`. The capsule's label is `--color-text-foreground-secondary` on its 5% (12% in dark) fill: 5.2:1 in dark and 4.9:1 in light, where the muted text it replaced measured 4.0:1 in dark. Never type a shortcut as words ("Cmd F", "Cmd+Enter") in a label, hint or description. Doc only.

### List rows and menus

List rows (`TreeRow`, sidebar rows, menu and command items) are 28px high with an 8px radius. Menus are `--radius-menu` panels (14px; 12px in the dark SpaceVibe preset) on the floating surface below. A menu has no separator lines: groups (`MenuGroup`, `SelectGroup`, `ComboboxGroup`) are split by 8px of space, and a run of rows that needs a break becomes its own group. `ContextMenuItem.separatorBefore` keeps its name but the browser flyout draws 8px of space, not a line (native macOS menus keep theirs).

**The Overflowing-List Rule.** A row or group label with a fixed height (`h-7`) inside a height-capped `flex-col` scroll box (`max-h-*` with `overflow-y-auto`) carries `shrink-0`, or the box sets `[&>*]:shrink-0`. Its browser test renders more rows than the cap and calls `expectOverflowingListKeepsRowHeight` (`apps/web/src/test/listOverflow.ts`), which checks that the list scrolls and every row keeps its height. Why: without it flexbox squashes each row to one line of text (about 20px) once the list overflows, and a fixture or mock with a few rows never shows it; the New project picker shipped that way (2026-12-18). The `ui/` menu, select, combobox and command lists scroll a block, not a flex column, so they are not affected.

**The Floating-Surface Rule.** Menu, select, combobox, popover, tooltip, hover card and toast share one material, `FLOATING_OVERLAY_SURFACE_CLASS_NAME` in `apps/web/src/surfaceStyles.ts`: the theme's popover fill at full opacity, a 1px `--border` ring and `--shadow-elevated`. No backdrop blur, no translucent fill, no glass cutout, also on a glass window. Radius comes from the role: tooltip 8px (`rounded-lg`), menu and popover `--radius-menu`, toast `--radius-toast`. Dialogs and the palette take `--shadow-dialog` instead. Why: a see-through menu over text read as clutter, and one recipe keeps every popup the same weight (owner, D7). Popover titles are 500 (`PopoverTitle`). Menus stay compact: variants of one action (handoff targets, copy variants, fork targets) share one parent row that opens a submenu instead of each taking a top-level line. Imperative context menus get this from `children` on `ContextMenuItem` via `apps/web/src/lib/contextMenuGroup.ts` (a native submenu on desktop, a flyout in the browser); React menus use `MenuSub` from `apps/web/src/components/ui/menu.tsx`. A group with a single entry stays a plain row. The open thread row takes the open-item fill, not an accent bar.

### Inputs

32px fields with a 12px radius (8px in the dark SpaceVibe preset) and the control fill. Focus uses the soft brand ring (`--focus-ring-soft`); only text fields get a glow.

### Cards, dialogs and sheets

Cards are 16px-radius panels with a 1px ring. Dialogs are 22px-radius panels (16px in the dark SpaceVibe preset) with `--shadow-dialog`; one-time announcements reuse `AnnouncementSheet`. Open/close motion comes from `lib/disclosureMotion.ts`, including reduced motion.

**The Stage Rule.** A dialog or alert dialog sits on a stage: centred in the main column (the area right of the sidebar), not the window, under the full-window `bg-black/60` scrim. `apps/web/src/lib/mainColumnStage.ts` publishes the column as `--main-column-left` and `--main-column-width`; with no column (onboarding, no sidebar) the stage is the window. A dialog has no close X: Esc and a footer button close it, and a dialog with no other action gets a secondary Close (`DialogCloseFooter`). Footer buttons are 32px tall with 12px side padding, as wide as their label and 12px apart, with no keycaps inside. The title is `font-display` at 500 in `text-ui-xl` with `leading-6`. The popup is the popover fill at full opacity with a 1px `--border` ring, `--radius-dialog` and `--shadow-dialog`, no blur. A body that overflows scrolls inside the popup with a visible scrollbar and no bottom fade; the header and footer stay put. Why: the user keeps their place in the column they were working in, and Cancel and Esc are enough to leave (owner, D6 and D7). Exception: the illustrated feature announcement keeps the close on its hero, because it may have no dismiss button. `apps/web/src/components/ui/dialog.browser.tsx` checks the stage, the missing X, Esc and the 32px buttons.

**The Confirm Rule.** A confirm names its action and the item it acts on: the title says what happens, the footer verb repeats it ("Delete thread", never "OK", "Yes" or "Confirm"), and an item block (window fill, 8px radius) shows the full thread title, wrapping and never clamped, with its 12px agent icon and the branch in 12px muted text; a path is mono, shown in full, and wraps only after a slash. A destructive confirm uses the `destructive` button (`#e02e2a` fill, `--destructive-foreground` label, white in both SpaceVibe themes, 4.57:1) and opens with focus on Cancel, so Enter alone never deletes; any other confirm focuses its primary. Callers pass a `ConfirmRequest` (`packages/contracts/src/confirm.ts`) to `api.dialogs.confirm`; a plain string still works. Desktop confirms open in the app and fall back to the native box only when no window can show one. Why: a bare Yes made the user read the sentence to learn what it deletes (owner, D9, D10). `apps/web/src/components/InAppConfirmDialog.browser.tsx` checks focus, Enter, the verb and the wrapping.

**The Island Rule.** Toasts live in one island docked 8px above the composer, as wide as the composer, newest nearest it; on pages without a composer it sits 16px above the bottom of the main column. Two messages show in full; a third and later collapse behind a "+N" button that opens the stack upward. The island uses the floating surface, stays above the dialog scrim, and the dialog stage ends at its top edge (`--message-island-top`), except over the centred landing composer, where the stage keeps the full column; when a dialog needs the room the island shows only its newest message. The transcript reserves the island's height without moving a reader who scrolled away. Errors stay until dismissed; other messages close after 8 seconds and pause on hover. Why: messages appear where the user is already looking, and never cover the top bar (owner, D6). `apps/web/src/components/ui/toast.browser.tsx` checks the dock, the +N stack, the lifetimes and the stage.

**The Palette Rule.** ⌘K rises from the composer: as wide as the composer, its bottom edge on the composer's bottom edge, at most 504px tall and at least 16px below the window top (`--composer-left`, `--composer-width`, `--composer-bottom` from `lib/mainColumnStage.ts`); without a composer it rises from 16px above the main column's bottom, centred at the chat width. It sits on the floating fill with `--shadow-dialog` and `--radius-dialog` under the full-window scrim; the messages island stays above it. The input is at the bottom and the first result next to it, later results going upward: ↑ moves away from the input, ↓ comes back, Enter picks the lit row, and the DOM order reads from the input outward. Rows are 28px with the menu-item radius. When results scroll, the group label at the top edge stays pinned on the popover fill and rows pass under it, no fade. ⌘P keeps the centred palette. Why: the palette opens where the user is typing, never at the top centre of the window (owner, D2, D5). `apps/web/src/components/SidebarSearchPalette.browser.tsx` checks the geometry, keys and pinned label.

**The New Project Rule.** The new-thread page may offer up to three folders from the user's agents' history above the composer: 28px rows, 12px side padding, no fill until hover (the open-item fill in light), a muted 16px folder icon, the name, and "<agent> · <time> ago" at the right; on hover the detail becomes the path, middle-truncated. "Work in a project" under the composer opens the picker inside the composer dock (Composer Dock; a Group's container chat keeps a popup under the trigger): a 32px field with a 16px search icon and, beside it, a 24px ghost "This computer" chip in muted 12px text (a chevron when it is a computer menu); 28px rows with 14px muted icons that keep their height when the list scrolls, about five before it does (owner, 2026-12-22); Escape or a press outside closes it. Each project row carries the project's own icon and a pin button, shown on the lit or hovered row and always once pinned; pinned projects lead the list and are the sidebar's pins (owner, 2026-12-22). The list holds projects, history (each with "<agent> · <time> ago"), a typed path (a `Tab` capsule and "completes" on the lit row), a GitHub repository (its detail "Clones into <folder>", with the folder in mono; with "Change where it clones…" and "Clone into another folder name…", the name prefilled from the repository and checked like any folder name), "Choose a folder…", another computer and, only once a folder waits on the draft, "Add without a chat". The new-thread picker has no "Don't work in a project" row (owner, 2026-12-18); a Group's container chat keeps it. The "This computer" chip is a computer menu when other computers are connected: with another computer chosen the field browses that computer's folders, a picked folder or repository is created or cloned there at once (the dock row shows the clone's progress and Cancel), the Space is filed and the workspace opens; an unreachable computer leaves disabled rows that say why. A folder that is not a project shows as one row in the dock: its name (which reopens the list), a neutral "New project" chip, "Created when you send" and a clear button; nothing is created on this computer until the first message or "Add without a chat". There is no Create project dialog: every add-project entry (the sidebar and Space "+", ⇧⌘O, ⌘K, a remote workspace, New thread with no project) opens a new-thread page with the picker open. Why: adding a project costs one click and no dialog (owner, D13, D14). `apps/web/src/components/chat/NewProjectPicker.browser.tsx` and `NewProjectPicker.remote.browser.tsx` check the states, and the entries are checked in `ChatView.browser.tsx`.

### Data & Feedback

The first load of content whose shape is known (a list, a panel, a preview) shows `Skeleton` blocks in that shape; a wait the user started shows `Spinner` (`components/ui/spinner.tsx`) on the control or row that started it; agent work in progress uses the `shimmer` text class.

**The Skeleton-or-Spinner Rule.** Use a skeleton where the layout is known before the data, and a spinner on the control where the user's own action is pending; never a page-level spinner over content the user already sees. Why: the skeleton keeps the layout still when data lands, and the spinner on the control answers "did my click register". Doc only.

### Domain-Specific Components

#### Signature: the floating shell

The sidebar and right dock are the only two cards in the frame: 16px radius, 1px ring, panel background, content clipped to the radius, 8px from the window edge. The sidebar header holds the window controls, the SpaceVibe mark, back and forward and the sidebar toggle (see Sidebar).

#### Sidebar

The sidebar card is 240px by default; a width the user resized to is restored over it. The header holds, left to right: the macOS window controls (90px reserved from the window's left edge), the SpaceVibe mark (icon only, 20px, no wordmark), back and forward, then the sidebar toggle (D22, D30; `AppShellTopStrip.tsx`). The strip is its own 26px header (`routes/_chat.tsx`: the window's 44px top band minus the card's inset and ring on both sides), so the toggle stays centred on the native traffic lights. Then the search field with `⌘K` and the new-thread button beside it. Then, top to bottom: Pinned (only when a thread is pinned), the view row, and the threads of the current view. No tab bar: the thread list is Home. The Spaces row is not built yet (see section 9).

- **Pinned.** Its own section under the search row, above the first project, labelled "Pinned", shown only when a thread is pinned; it heads the Projects and Recent views. Rows are the two-line thread row with the project name on line 2 in place of the branch. What pinned rows do stays: remote pinned threads with their computer name, the child-thread count, jump shortcuts, unpin from hover and the context menu (D44).
- **View row.** Its own 28px row under Pinned: the current view's name with a chevron ("Projects ▾"). At its right edge, in the Projects view only: the Add project `+` (tooltip with ⇧⌘O, opening below like the other sidebar icon tooltips so it never covers the search field) and expand/collapse all. Add project also stays on ⇧⌘O, in the ⌘K palette and on New thread when no project exists; each opens a new-thread page with the New project picker open. The view menu lists the four views, then the project and thread sort options and "Working and unread on top", then Mark all as read. The sort options show only in the Projects view; the menu has no Clear read priority, since there is no Priority section to clear (D46). The chosen view is kept under its own storage key (`workspaceSidebarViews.logic.ts`).
- **Views.** Four views of the same threads: Projects (default; grouped by project), Recent (every project in one list, newest activity first, split Today and Earlier), Done (threads marked done) and Snoozed (snoozed threads with return now). Mark done joins pin and archive in the row hover actions and the context menu; marking a thread done moves it from Projects and Recent to Done and back (D45). Recent, Done and Snoozed reuse `SidebarActivityView` (`workspaceView`) with two-line rows, follow the active space like Projects and list threads with no turn yet too, so a thread marked done never drops out of every view. Projects leaves out top-level threads marked done (nested ones stay, since Done lists only top-level threads) and has no Snoozed section. There is no Activity view and no Activity bell: the views replace the activity feed, and its project scope filter and two-line latest-reply preview are gone (D29, D45).
- **No project group.** Replaces the Chats section in the Projects view, drawn with the project row anatomy (icon, name, chevron at the right edge) in place of the muted "Chats" label. Its chats are ordinary two-line thread rows; line 2 shows the agent logo only, since there is no branch; a chat on another computer shows the computer name there (D49). Hover on the group row offers New chat (the existing action and its shortcut); collapse, Show more/less and the `showChatsSection` setting stay. In Recent, Done and Snoozed, chats mix with other threads and line 2 reads "No project" (D47).
- **Footer.** Icon buttons: Tasks, Code review and Usage (open their page in the main column; return by picking a thread), Settings at the right end (swaps the sidebar for the section list; Settings and Automations show a back button before their title, `SidebarPanelTitle` `onBack`, since there is no Home tab). No Activity icon and no needs-you badge. Kanban is a view inside Tasks. Inbox keeps no entry point in the sidebar or footer; its route and code (`components/inbox/InboxView.tsx`) stay so it can return (D55).
- **Project row.** Favicon, name at 500, the chevron at the right edge with the hidden-thread count left of it when collapsed. Collapsed, the row also shows the D21 glyph of its most urgent thread (D57; no colour-only dot); expanded it shows none, since its thread rows carry their own glyphs. The project-script run dot stays beside it. Projects on other computers stay mixed into the list: their row shows the computer name in muted text after the project name and no globe badge; the name appears only on remote projects, so it marks both that the project is remote and where it runs. The remote project and thread actions stay as before (D49).
- **Thread row.** Two lines.
  - **Line 1.** The child-thread count before the title, the title, and the status at the right edge as one 12px glyph whose shape names the state, so no state relies on colour alone (D21). Needs you: shield (pending approval), `message-circle-question` (awaiting input), `clipboard-list` (plan ready; no check mark, so it never reads as done), clock (reminder). Working: the spinner (working, connecting or preparing a worktree) and the existing dashed ring (in background). Done: `circle-check` outline (completed and unread), at the same outline weight as the others so it never outweighs a needs-you glyph. The unsent-draft pencil stays, in the muted text colour (#8f8f8f), never orange, so orange stays reserved for the needs-you glyphs and a row never shows two orange glyphs (D59). Idle shows no glyph. No status uses the pink accent. Keep the spinner and dashed-ring geometry and their reduced-motion behaviour (`ThreadRunningSpinner.tsx`). The state name lives in the tooltip and screen-reader text (`SidebarStatusShapeGlyph`). Holding ⌘ shows the ⌘1–9 jump label in the status slot (D50). There is no failed thread state, so no red glyph.
  - **Finish transition.** When a thread finishes while its row is visible, the spinner plays once into the done glyph in about 400ms: the arc closes into a ring that turns green, then the check draws in. It never replays on load or when a project is expanded or the view changes, and it plays only from the spinner: a thread that reaches done from a needs-you glyph or the dashed ring does not play it, nor does a collapsed project row's glyph (D57), which stands for whichever thread is most urgent; reduced motion shows the done glyph directly. The ring starts where the spinner's arc was, at its stroke weight, and thins to the done glyph's (`index.css` `--animate-thread-finish-*`).
  - **Line 2.** A 12px agent logo in the agent's own colours (D26), then the branch, then the pull request, worktree, fork and automation chips at the right end as 12px muted glyphs (the PR chip keeps its state colour). The branch truncates first; the chips never do. After a handoff the logo becomes the source and target pair, and it carries the terminal badge (count or terminal glyph). Under Pinned (D44) and in Recent, Done and Snoozed (D58), a local thread's line 2 shows the project name in place of the branch; the Projects view keeps the branch, and the open thread keeps it in the composer's branch control. A remote thread outside its project (Pinned, Recent, Done, Snoozed) reads `project · computer`; inside a remote project, thread rows carry no computer marker (D49). In Recent, Done and Snoozed a chat reads "No project" (D47).
  - No timestamp (it stays in the hover card), no agent name, no status word, no diff figures. On hover, pin, Mark done and archive take the status slot.

#### Top bar

One 44px row: the title (or the lineage row), the Git split button, the terminal toggle and the right-panel toggle (`ChatHeader.tsx`, wherever the Environment panel exists; the editor rail keeps its header). Hubs are hidden (D48, see Right panel), so the bar has no Hub or Library toggle. The bar has no header settings: "Project actions" and "Hand off" are gone (D53), and Settings › Layout keeps Environment actions.

- **Back and forward.** `AppNavigationButtons` (⌘[ and ⌘], disabled when there is nowhere to go) sit in the sidebar header after the mark and before the toggle while the sidebar is open. While it is collapsed, back, forward and the toggle move into the route header before the title, in that order; the mark does not (D22).
- **Git split button.** The existing `GitActionsControl`. Its label follows the repo state (Commit, Commit & push, Commit, push & PR, Pull, Push, View PR, Create branch, Sync branch); its chevron opens the Git menu (Commit on new branch, Commit, Commit & push or Push, Create PR or View PR). It keeps the rule in [Chat transcript](#chat-transcript): in place and disabled while a turn runs.
- **Lineage row.** In a child thread the parent chain sits before the title on the same row: muted links separated by `/`, each opening that thread; the title stays ink. Never a second line; when space runs out, parents truncate before the title. A thread without parents shows the title alone.
- **Thread tabs.** The open-thread tab strip is the `showOpenThreadTabs` setting, off by default for new profiles. When on, its tabs take the title's place and keep ⌘W, Ctrl+←/→, close left, right and others, and drag reorder. A stored `true` from before the off default is reset once at startup (`threadTabsDefaultReset.ts`); turning it on in Settings › Layout afterwards sticks.
- **Right-panel toggle.** Carries the rate-limit attention dot.
- **Not on the bar.** Project scripts (they run from Environment › Actions and their keybindings), handoff (the composer model picker switches the agent on the next send; the thread context menu keeps both handoff kinds), open in editor and provider usage (Environment › Editor and Usage), the design canvas and the Environment toggle (right-panel tabs). Find in thread keeps its ⌘F bar; it was never a top-bar control.

#### Composer

The prompt input of the chat column, on the landing and inside a thread. It sits on the panel background so it lifts off the flat main column; the card is 16px in the dark SpaceVibe preset.

- **Empty landing.** One card directly under the heading "What are we building?", centred, at most 560px wide, with no logo above the heading and no project name in it. Inside a thread the composer keeps its place at the bottom. Neither has a tray or a single-row layout.
- **Placeholder.** "Ask for a change, a review or an answer" in `--color-text-foreground-secondary` (4.5:1 in dark and light).
- **Tiles.** Every control is a 28px tile with an 8px radius on the field fill, with the open-item fill layered over it on hover and while its menu is open (`Button variant="tile"`; `components/chat/composerTiles.ts`). Keyboard focus is the standard ring.
- **Action row.** Left: `+`, the Plan or Debug tile while that mode is on (a click returns to normal), the model tile, the permission tile, then the context meter and the plan sidebar button when they exist. Right: the mic, then a 32px square send: neutral while there is nothing to send, the accent once there is (`Button variant="tile-send"`). Stop and Resume take the same square; Next question, Submit answers and the Implement split keep their labels at 32px with the 8px radius. Nothing moves below the card when the composer is narrow.
- **Model tile.** Maker logo, model name, then the effort in an inner pill on the open-item fill (8px radius, secondary text) and, while Fast is on, a bolt badge in `--runtime-full-access-accent`. Only the model name truncates, ending in "…". The model menu is described below.
- **Permission tile.** Icon only: `lock` for Ask for approval, `key-round` for Approve for me, `lock-open` in `--runtime-full-access-accent` for the full-access level. The accessible name and tooltip read "Permissions: <level>"; a change that waits for the next turn adds "Applies next turn" and a corner dot. The popover is 320px: icon, name and description per level, descriptions in `--color-text-foreground-secondary` so the selected row stays at 4.5:1.
- **Context tiles.** Centred under the card, wrapping: the computer (only when a second computer is connected), project, branch, then where the chat runs: "Local" or "New worktree" (an existing worktree reads "Worktree"). Without git, the project tile alone. Project and branch keep at least 120px before the row wraps, then end in "…". Inside a thread the same strip holds branch and run-in.
- **`+` menu.** 280px, 12px radius, 28px rows, two groups split by space. Files and folders, Attach app, Goal with its description; then Plan mode and Debug mode as one-of check rows, Fast mode and Temporary chat as switches. Temporary chat shows only for a draft with no messages.
- **Temporary chat.** While on, an icon-only tile in the accent text colour ends the context row, and the thread's context strip after the first send. It is an action, not a toggle: its accessible name is its tooltip ("Not saved: deleted when you leave. Click to keep it."), and a click keeps the chat.

#### Model menu

The menu the composer's model tile opens (`ComposerModelMenuPanel.tsx`). The tile itself belongs to Composer, and the menu does not change it while open.

- **Shell.** `min(480px, 92vw)`, 12px radius: search across all agents on top, the rail and the tile column in the middle, the footer below. Only the tile column and an overflowing rail scroll. No dividers.
- **Rail.** A 40px icon-only column: Starred, one icon per agent account (with `ProviderAccountDot` when an agent has several), and Add agent pinned last. Tooltips name the agent and account; the open entry takes the open-item fill; an account that cannot be used dims and its tooltip says why. A thread locked to an agent shows that agent and account only, with no Add agent.
- **Tiles.** 48px, two columns, one column below 400px, 8px radius. Line 1 is the maker's logo and the model name, line 2 the context size (a starred preset: agent, account, effort and speed). A maker without a logo gets the neutral glyph, never the agent's logo. Rest is the secondary button fill; hover, focus and the selected tile take the open-item fill, and the selected tile adds a check. The star sits top right: on hover, focus and touch, always when starred. `⌘1`–`⌘9` hints show only while the modifier is held.
- **Picking.** A pick keeps the menu open when the model has an effort ladder; the selected tile again or Esc closes it.
- **Search.** Rail icons with matches carry a count and the others dim; the tiles shown belong to the open entry if it has matches, else the first that does.
- **Footer.** A labelled `Fast` toggle (a `Fast ▾` menu when the model has Ultrafast), the effort segments centred, and reset. One segment per API level with short labels (`Med`, `XHigh`) and the full name in tooltip and accessible name; Ultrathink and Ultracode sit behind a last `Ultra ▾` segment. Segments use a concentric radius (`calc(var(--radius-md) - 2px)`). Every other trait, and an effort that is not a short ladder (OpenCode's Variant), is a `Trait … value ›` row.
- **Keyboard.** Tab moves between search, rail, tiles and footer; arrows move inside each, in two dimensions in the tiles; Enter picks.

#### Chat transcript

Outcome first: each agent turn says whether it worked and what changed before the story of how.

- **Outcome card.** A turn that changed files or ran checks opens with one card (`TurnOutcomeCard.tsx`): 16px radius, 1px ring, panel fill, 28px rows inside, no dividers between rows. Head: state icon, title in `text-ui-lg` medium, then total +/− (only with two or more files) and the turn's time in a fixed end slot. Then up to five file rows (`EditedFileRow` `plain`) and "N more files", then the check chips with Undo and Review at the row's end.
- **State colour lives in the icon.** Green check: every check passed. Red octagon and "Checks failed": any check failed. Orange triangle with a "Not checked" chip: files changed and no check ran. Red octagon "Stopped: <reason>": the provider ended the turn, kept apart from a failed command. Orange triangle "Stopped by you". Never a grey state icon.
- **A check is named, not guessed.** A command counts as a check only when the classifier in `turnOutcome.logic.ts` recognises a test, lint, typecheck, check or build run (repo scripts included); its exit code decides pass or fail.
- **Answer-only turns get no card.** The answer stands alone, with the steps fold under it.
- **Steps fold at the turn's end.** "How it got there · N steps" closes a settled turn; a running turn shows "Steps so far · N steps". Tool runs inside read as nouns: "3 edits in 2 files · 1 command · 3 files read". Open and close with `DisclosureRegion`.
- **Running row.** One card row of fixed height (40px): what the agent is doing now ("Running `bun run lint`", "Editing", "Reading", or "Thinking") and the turn timer in a fixed right slot, so nothing below it moves while it counts.
- **Density.** Settings › Chats › Work detail: Compact (default; steps behind the fold), Thinking (reasoning shown, tool runs grouped), Full (every step on its own row). It is never changed from the chat screen.
- **Prompt.** The user's prompt sits on the column's left edge in `--muted-foreground`, no bubble, clamped at 6 lines with Show more whenever the clamp cuts. Chat text keeps its sizes, line heights and weights. The approved right-aligned bubble that replaces this is not built (section 9).
- **Header slots.** The diff badge keeps a 112px width (`w-28`); the labelled git button is at least 112px (`min-w-28`) and grows only when a longer label would otherwise spill past its border; counts of 1,000 or more shorten to "1.2k" (`lib/formatShortCount.ts`). Commit and Push stay in place, disabled, while a turn runs: tooltip "Wait for the agent to finish", a press shows "The agent is still working" with Stop.

#### Terminal strip

The chat's terminal (`ThreadTerminalStrip.tsx`, D51). ⌘J and the top-bar terminal toggle open a 240px strip (at most half the column) across the bottom of the main column; the chat and the composer stay usable above it. It paints `--terminal-surface`, xterm included, and draws no line above itself. A 40px row holds the shell tabs (the right dock's `SurfaceTabChip`: close on the icon, running and needs-you marks after the label), then New terminal, Maximize or Restore, and Hide terminal as 28px icon buttons. Maximize grows the same element to the whole column, so shells do not remount. The chat stays mounted behind a maximized terminal. Hiding keeps every shell running; closing a tab ends that shell, and closing the last tab closes the strip. ⌘W ends a shell only from inside the strip or while it is maximized. Keyboard focus moves between a shell and the composer only on a request (a click, a shortcut, a tab): a thread switch, a composer that becomes enabled again or a shell that exits must not move it, because Enter means "run" on one side and "send" on the other. Every thread gets the same strip: a terminal-first thread opens with it maximized, and ⌘J reopens it as the strip. Only the editor rail keeps a full-column terminal, which shows the tab row (without Maximize) once the thread has several shells. The right-panel Terminal pane is separate and unchanged.

#### Right panel

The right dock's tabs are the open panes: icon and label each, the active tab on the open-item fill with a close button, `+` for Add panel, overflow into a trailing button, maximize and collapse at the right end. Tab labels keep the code's names ("Diff", "Explorer"); the `+` menu uses the names the empty panel's launcher already shows (Review, Files, Source control), so both entry points read the same. It is built on the single chat surface only: split panes and the editor rail have no right panel. ChatView still owns the Environment panel and portals it into the dock's tab (`WorkspacePaneSlot.tsx`); the header has no Environment toggle and no floating overlay, and the transcript reserves no inset for it. The contents of every other pane kind belong to a separate "Right panel contents" spec (D71). The `+` menu adds these pane kinds:

- **Environment.** Every section and section setting of the former overlay (branch and worktree, Changes, Actions, local servers, side chats, subagents, background tasks, Usage, Repository and pull request, Editor, recap, pinned, project instructions, notes), without the Commit and Push buttons, which the top bar's split button owns.
- **Design.** The existing `canvas` pane: opens this thread's latest canvas, goes to `/canvas` to pick or create one when there is none, and to the locked page without Pro.
- **Hub and Library.** Hidden since 2026-12-14 (D48): Hubs are off in Stable and Beta for every profile, including one that already has hubs, with no Settings switch. Nothing creates or opens a hub, hub projects and their threads (the coordinator and its workers, also those in linked repositories) appear in no list, and the Hub and Library panels, toggles and overlays do not render. The code, migrations and stored hub data stay; `HIDDEN_FEATURES` in `packages/shared/src/betaFeatures.ts` turns the feature off and the server refuses its APIs. If Hubs return, the approved direction stands: Hub and Library become right-panel tabs offered only in a hub chat, a new hub's coordinator chat opens on the Hub tab, and closing it is remembered per hub.

#### Diff pane

The Diff tab of the right dock (`DiffPanel` `workspaceLayout`, shipped 2026-12-16). The editor rail, split panes, the PR Code tab and the Git pane keep the classic layout.

- **Layout.** Two header rows on the card fill with a 12px inset: row 1 holds one source menu (Changes, Turns and Compare with in one list) and the Git split button; row 2 holds the file count with +N −N, then previous and next change, jump to file, the file list, reload and view options. There is no close button, since the tab's × closes the pane. Wrap is on and stacked is the default unless the thread has a stored mode; both stay switchable in view options. The file list opens above the diff and takes at most 45% of the pane. File rows are 32px, sticky, on the row-hover fill with no ring and no file-type icon (the extension is in the name), and a new file carries a New tag. The change-marker rail starts off; the View menu's Change markers switch turns it on. Changed rows blend the diff colour at 10% over the card, changed words at 38% (dark) and 28% (light), with a 2px bar on the number cell. Line blame and the partial-diff warning stay inside the pane. An empty selection names the next step (Compare with…, Show working tree). Outside a repo only the Git control row shows, so Initialize Git stays reachable.
- **Diff colours.** Role tokens `--diff-added-text` and `--diff-removed-text` colour the +N −N counts, `--diff-added-number` and `--diff-removed-number` colour changed-row line numbers; only the workspace Diff pane reads them. Light uses #016630 and #c0262a for both (at least 5.98:1 and 4.94:1 on the card and row tints; the shipped light pair measures 2.94:1 to 4.29:1). Dark counts are #00a240 and #f47067, dark numbers #34d058 (7.49:1) and #f47067 (5.60:1); the −N count shares the removed-number colour because #e02e2a measured 3.47:1 there (owner, 2026-12-16).

#### Settings pages

Built from `components/settings/SettingsPanelPrimitives.tsx` and the classes in `apps/web/src/settingsPanelStyles.ts`. A page does not restyle a row, a label or a card locally; a change goes into those two files so every page moves together.

- **Page head.** The page title in `font-display`. Explanations live in each group's short hint, not in a page-wide description under the title (owner decision, 2026-12-12). No breadcrumb: the settings sidebar already shows where the user is. A breadcrumb is allowed only for a page one level deeper than the sidebar lists (an agent's detail page).
- **Lane.** Every page sits in one 624px column (`max-w-2xl` with 24px side padding), so the title and the groups do not move when the user switches pages. A wide block (the connector grid) fits the column through container queries instead of widening it.
- **Usage page.** The numbers are not a Settings page: `/usage` (`components/usage/UsagePage.tsx`) is one 720px lane holding Limits, This period, Where it went, When you work and a closed "How these numbers are counted". Limits are a card per account with a full-width meter per window, in two columns when the lane allows; each column stacks on its own (down the left, then down the right), never in rows, so a tall card leaves no hole beside a short one; a low account's card is edged in the warning colour and badged Low; accounts that are signed out or cannot be read share one card. This period opens with four figures at the `ui-xl` size, weight 500, (cost and tokens pick what the chart and Where it went measure) over a 210px daily chart with a dashed daily average. Where it went is one share bar over a grid of figures. When you work tints its cells with the accent and names the busiest time. Period and scope sit on This period, the group they change. Settings › Usage holds only the display options and a row that opens the page. Source: owner, 2026-12-22 (picked the bolder level of each block).
- **Empty and status lines.** A group with nothing to list shows one muted line in a card that looks like every other card on the page (`SettingsEmptyState layout="row"`), under the group's label, never a dashed box or a large icon. Page and group actions (Refresh, Reset all to defaults, Add custom) are `secondary` `sm` buttons; a solid button is left for the submit of a form on the page (Create connection).
- **Group label.** `SETTINGS_SECTION_LABEL_CLASS_NAME`: `text-ui`, 400, muted, above its card. Never ink or 500 (the Distinct-Steps Rule).
- **Row.** `SettingsRow`: 12px left and right, `--app-density-settings-row-padding-y` (10px at Regular) top and bottom, title `text-ui` 500 in `foreground`, description `text-ui` muted under it, the control at the right edge and vertically centred. Rows never get shorter than this in a mock or a page; a denser screen comes from the user's Density setting (`lib/appDensity.ts`), not from picking smaller tokens.
- **Controls in a row.** `default` size (32px). Every control in one card shares that height and the card's right edge, and selects in one card share one width. A segmented control is used for two to four short, mutually exclusive values; on one page either every segmented control shows icons or none does.
- **Same value, same control.** A kind of value is edited the same way on every page: a font is picked from a select, a size with the stepper, a shortcut with `ShortcutKbd` and the recorder. A free text field is only for values with no fixed list (a path, a command).
- **Sidebar.** Entry labels in `foreground`, icons muted, the selected entry on the hover fill. Once the list holds more than seven entries it keeps its group labels; blank gaps alone do not say why entries belong together. A count badge names what it counts in its tooltip and uses the warning colour only for items that need the user's action.
- **Names.** Pages, groups and settings use the word a user would type into search: "Appearance", "Notifications", "Keyboard shortcuts", "Theme", not a coined word ("Look", "Space"). SpaceVibe's own voice belongs in descriptions and messages, not in navigation nouns. Renaming a page or a setting is an owner decision, and settings search keeps finding the old name.
- **Pages and groups.** The sidebar lists Overview, then nine pages in three groups: Agents and tools (Agents, Usage, Tools), Workspace (Chats, Appearance, Keyboard shortcuts) and This computer (Devices, Storage, System). `apps/web/src/settingsPages.ts` maps each page to its sections. Overview opens first: a Needs you card (accounts to sign in, agent CLIs with an update; its count badges the Overview row in the warning colour, and the Settings button in the rail and tab bar carries the rail's corner dot with the count in its label) and four cards that open Agents, the Usage page, Devices and Storage, each with that page's lead figure at 14px 500, never larger, and its Usage meters grey until a quarter or less is left. An agent CLI update never raises a toast, because it is not work blocked on the user (PRODUCT.md, Interrupt on purpose). Agents shows one card per installed agent (`components/settings/providers/AgentCard.tsx`): logo, name, a status dot only for connected (green), needs you (orange) or unavailable (red), the status and CLI version on one muted line, Sign in or Update on the card, a `…` menu (Show in model picker, Move up and Move down, Add account…, Import directory…, Turn off) and a chevron that opens the agent's CLI fields in place. Its accounts sit inside the card, indented to the name, each with who is signed in and its plan, a usage meter per window and its own `…` menu; the drag grip shows beside the card on hover only. Off and Not installed fold into one 28px row each under the cards. Chats and System mix rows from several old sections into the drawn groups (`SETTINGS_PAGE_BLOCKS` in `settingsPages.ts`, each group a `SettingsPageBlock` placed by its CSS order): Chats has New chats, Conversation, Notifications, Voice, Code review and Safety confirmations; System has General, Privacy, Getting started, About, Repair and Reset. Appearance has Theme (Mode as a three-way segmented control, and a Theme pack row whose Edit opens both pack editors in place), Fonts, Layout, Sidebar, Chat header, Environment (its section switches in one Sections group) and Window (desktop only). Restore every setting is one row in System › Reset that counts the changed settings, not a header button; the Repair group shows only when a repair applies (a signed-in browser, or local state to rebuild); Stay awake for remote access sits on Devices. A section still in beta carries an outline `sm` Beta badge beside its first group heading (`badge` on `SettingsSectionShell`, from `settingsSectionBadge`). A row's text button is 28px (`sm`). Page groups (`SettingsSection` with `divided={false}`) carry an optional one-line hint at 12px under their label and no lines between rows. A page stacks its sections 24px apart under one title; an old `?section=` link opens the page that holds the section and holds that section's block at the top while the blocks above it load.

## 5. Layout Principles

### Grid & Structure

Two floating cards, the sidebar (default 240px) and the right dock, with an 8px gap to the window edge and to the main column. A fresh right dock opens at 40% of the area right of the sidebar and never narrower than 360px, so the chat stays the wider column (about 457px of dock and 720px of chat at a 1440px window); below about 1200px it sits at the 360px minimum. Widths are defaults only; resizing, min/max limits and persisted widths are kept. Below 720px the sidebar becomes a drawer.

### Whitespace Strategy

Padding, margin and gap use only 4, 8, 12, 16 and 24px. Default inner padding is 12px; icon-to-label gap is 8px. A border-compensated `calc(--spacing(n)-1px)` counts as step n; 1–2px optical nudges that align a glyph are exempt.

### Density

Controls are 28px (list rows, small controls; `--control-height-sm`) or 32px (main text buttons; `--control-height`). Smaller sizes (`xs`, `icon-xs`, chips) are opt-in for dense chrome only; larger sizes for hero actions only.

### Overflow & Truncation

- **Scroll edges:** scrolling content fades at its edges over `--scroll-edge-fade-size` (24px) instead of drawing a line.
- **Truncation:** text that does not fit is cut at the end (`truncate` for one line, `line-clamp-N` for a bounded block) inside a bounded box; it never pushes the layout wider.

**The End-Truncation Rule.** Truncate at the end, never the start or middle. Why: every one of the 561 truncations in the app already cuts at the end, so lists scan from the first word. Escape: a file path keeps its file name whole and lets the folder part truncate, because the name is what tells files apart. Doc only.

### Motion

Open/close transitions (disclosures, collapsible panels, width reveals, fades) share one timing from `apps/web/src/lib/disclosureMotion.ts`: 220ms `ease-out`, off under `motion-reduce`. Reuse its classes and components; do not add timing constants or bespoke toggle animations ([AGENTS.md](AGENTS.md)).

### Named Rules

**The No-Divider Rule.** Do not draw a line between stacked regions of a surface: under a pane or chat header, above a terminal strip, under a file list, above an action bar, between settings rows. Separate them with spacing and fill. The 1px ring around cards, inputs, menus, popovers and toasts stays. A stack that loses its lines keeps at least the padding it had with them; dropping a divider and shrinking the padding in the same change leaves rows with nothing to separate them.

## 6. Copy

English UI strings live in `packages/shared/src/locales/en/`. `packages/shared/src/locales/enCopy.test.ts` checks the rules marked below; legacy strings are ratcheted per file and may only go down.

**The Sentence-Case Rule.** Labels, buttons, menu items, titles and toasts capitalize the first word and names only ("Create branch", "Open in GitHub"). Do not set labels in all caps (`uppercase`) except codes, file-type badges and hex values. Why: about 3,460 of 3,580 short labels already do, and mixed case makes a menu look assembled from parts. Escape: `desktop.json` (the native macOS menu bar and system dialogs) keeps Title Case to match the system's own items; product and OS names keep their capitals (the `PROPER_NOUNS` list in the test). Title Case is tested; `uppercase` is doc only.

**The No-Em-Dash Rule.** No em dash (—) in product copy; use a period, comma, colon or parentheses. Why: an em dash glues two thoughts that read better as two sentences, and agents overuse it. Tested; `chat.json` still holds 3.

**The Ellipsis Rule.** Write "…" as one character, never "...". It ends three kinds of string: a pending state ("Saving…"), an input placeholder ("Search models…"), and a menu item or button that opens a dialog or picker asking for more input before the action runs ("Rename…", "Move to…"). An item that acts at once or only asks to confirm takes none ("Delete", "Archive"). Why: the dots promise one more step, as on macOS. The character is tested; the menu-item use is doc only.

**The Toast Voice Rule.** A toast title is a short phrase with no final period ("Could not archive thread"); its description is one or two full sentences ending in a period, the last one saying what to do ("Check the chat."). No exclamation marks. Why: 246 of 272 titles and 91 of 95 descriptions already read this way. Doc only.

## 7. Redesigning a screen

These rules apply to every mock and rebuild of an existing surface. They exist because a mock can use only allowed tokens and still look worse than the screen it replaces.

**The Beat-the-Before Rule.** A redesign must be better than the current screen, not only different from it. Before drawing, write down what the Before capture gets right (text steps, row height, control size, names, group labels, selected state) and keep each one unless the After fixes a named problem with it; say which problem in the mock's notes. Judge Before and After side by side at the same window size, theme, text size and data. An After that is denser, flatter, dimmer or harder to scan than the Before loses, however new it looks. Every control, action and status of the Before survives in the After or its removal is an owner decision; merging two controls that do different things (hide from the picker, turn off) counts as a removal. Escape: the owner approves the loss for a named gain. Doc only; for mocks, `mock-gate.mjs` is the machine check.

**The Role-Not-Smallest Rule.** A token from the scale is allowed, not automatically right. Pick each value by the role the element plays, from the anatomy in this file (card padding 12px, settings row padding, 32px controls where a row has room, 28px only in dense chrome), never the smallest token that fits. Why: 4px card padding and 28px controls pass every token lint and still read cramped. Doc only.

**The Keep-Wayfinding Rule.** Do not remove what tells the user where they are and what a group is: group labels, the page title, the selected state, an icon's tooltip, a status line that says what a setting is doing now ("Off · Idle"). Do not add a second signal for the same thing either (a breadcrumb beside a sidebar that already shows the page). Why: a cleaner-looking page that hides location makes every visit slower. Doc only.

**The Build-Matches-Mock Rule.** A build from an approved mock is checked against it before merge, not only against its own tests. Capture the build with realistic data (a long list that overflows, long names, every state the mock draws) and write a table per piece: row height, icon size, field and chip size, detail text, which rows show. Every element the build adds or drops (a row, a disabled state, an explanation line) is listed in the PR and needs the owner's OK, like any other UI change. Mock prompts include an overflow piece: more rows than the cap, long names, and the cap height stated. Why: the New project picker passed its tests and two reviews while its rows measured 21px instead of 28px and it carried rows the mock did not draw. Doc only.

**The Readable-Contrast Rule.** Text the user reads to act (entry labels, row titles, control values) stays in `foreground`; muted colour is for descriptions, group labels, metadata and placeholders only. Do not dim a whole list or an idle control to make the screen look calmer. Why: muted text everywhere leaves no difference between "read this" and "ignore this". Doc only.

## 8. Design System Notes for Generation

For prompting a design tool or drawing a mock. Every phrase below restates a rule above; it adds nothing.

### Language to Use

"Calm coding-agent workspace", "near-monochrome neutrals", "two floating cards on a flat window", "single pink accent for action, selection and focus", "no divider lines", "concentric radii", "13px dense type".

### Color References

SpaceVibe Pink #e34998 (dark) / #c42878 (light), Canvas #131315 / #f9f9fb, Panel #1b1b1d / #ffffff, Control #242427 / #f2f2f5, Ink #fcfcfc / #0d0d0d.

### Component Prompts

- "A 240px sidebar as a floating card: 16px radius, 1px ring, panel fill, 8px from the window edge, a header with the mark, back and forward and the toggle, 28px rows with 8px radius, the open thread on a slightly lighter fill."
- "An empty landing: the heading 'What are we building?' and one centred composer card at most 560px wide on the panel fill; below it a centred, wrapping row of 28px project, branch and 'Local' tiles."
- "A scrolling list piece: more rows than fit under a stated cap (for example 288px), long names truncated, every row still 28px, the list scrolled part way."
- "A settings card: rows with a 500-weight title and a muted description, a 32px control at the right edge, no lines between rows; a muted 400-weight group label above the card."

### Incremental Iteration

Change one thing per prompt. Keep the accent for the primary action, selection and focus. Do not add dividers, button or card shadows, a third font weight, or a full pill on anything but the primary text CTA.

## 9. Approved direction: workspace redesign

Approved by the owner on 2026-12-13 from mocks of the workspace screen in five states (done, running, waiting for approval, waiting for an answer, interrupted) and a component sheet; the sidebar parts, back and forward, the terminal strip, the outcome card and the light theme were settled on 2026-12-14. Most of it shipped in every build (Stable, Beta, Canary and dev) and lives in the sections it belongs to: dark role colours under Color Palette (Workspace roles), the radius scale under Shapes, and the Sidebar, Top bar, Composer, Model menu, Chat transcript and Right panel recipes under Domain-Specific Components. What is left below is approved but **not built**: no code reads these rules yet, so sections 1–8 stay the rules for code until a part lands; when it ships, move its rule into the section it belongs to and delete it here. The dark values were picked by the owner; the light values were derived by the agent (D56).

### Light values and the interrupted banner

The light theme and other theme packs keep today's tones and radii. The values below are approved for the light theme, with the two agent-derived colours for both themes; the terminal row shipped with the Terminal strip. New values become role tokens under the Token-Not-Hex Rule; the hex values are the SpaceVibe preset.

| Role                                                     | Dark                                                        | Light (agent-derived)                                       | Replaces                             |
| -------------------------------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------ |
| Window, Card, Field                                      | #131315, #1b1b1d, #242427                                   | #f9f9fb, #ffffff, #f2f2f5                                   | Canvas, Panel, Control (same values) |
| Row hover                                                | #222225                                                     | #f4f4f6                                                     | The current hover fill               |
| Open item: open thread row, open page's icon, active tab | #2c2c2f                                                     | #ebebee                                                     | The current selected fill            |
| Terminal (`--terminal-surface`)                          | #171719                                                     | #f1f1f3                                                     | New                                  |
| Ring                                                     | #262629                                                     | #e4e4e8                                                     | The hairline (`--border`)            |
| Muted text                                               | #939393                                                     | #666666                                                     | `muted-foreground`                   |
| Thread status                                            | Needs you #fe9a00, working #2b7fff, done and unread #00bc7d | Needs you #c96a00, working #1d6fe8, done and unread #0f8a5f | New; PR state keeps `--status-*`     |
| Interrupted banner red                                   | #fb414a                                                     | #c10007 (5.67:1 on the banner tint)                         | Light red-500 #fb2c36 (D60)          |
| Review label on the outcome card                         | Unchanged                                                   | #c42878 on #fdf0f6 (4.84:1)                                 | Light #e34998 on #fdf2f7 (D61)       |

The dark column of the first five roles shipped (Color Palette, Workspace roles); the dark interrupted red is not built either. The light column is the agent's proposal (D56, 2026-12-14: the owner asked the agent to derive it), not an owner pick like the dark one. Card and field keep today's light tones; window, hover, open item, terminal and ring take the Graphite hue (2026-12-17), and only the window and sidebar of these are built. The status colours are darker than the dark set because #fe9a00 and #00bc7d fall under 3:1 on white. Requirement: muted text at least 4.5:1 and every status glyph at least 3:1 on window, card and open item (measured: muted 4.82–5.74, needs you 3.18–3.79, working 3.93–4.68, done 3.66–4.36). The interrupted red and the Review label are agent-derived the same way (D60, D61, accepted by the owner on 2026-12-14) and need at least 4.5:1. The red colours the `Alert` error variant's icon, border and tint and the `destructive-outline` button text in `ThreadErrorBanner.tsx`; the banner tint is the red at 4% over the window, and the old #fb2c36 measures 3.61:1 on it. The Review label reuses the shipped light accent, so no new pink is introduced; the old pair measures 3.39:1.

### Not built yet

- **Spaces row.** One 28px switcher row replacing today's space name row and tab strip: the active space's icon and name with a chevron, between the search row and Pinned. Its menu lists Void and each space with icon, name, ⌘⌥ number and activity dot, then New space and Edit space. Dragging a project onto the row opens the menu to drop it on a space; Move to space stays in the project context menu. Every action of today's strip (select, create, edit, rename, delete, reorder, drop a project) stays reachable from the row or its menu. Approved, but building it is deferred and has no slot in the build order (D43).
- **User prompt.** A right-aligned bubble (#242427, 16px radius, at most 80% of the lane). Replaces the outcome-first "no bubble" prompt line in Chat transcript.

### Composer Dock

Approved by the owner on 2026-12-18 from Stitch mocks. Built so far: the frame (`ComposerDock.tsx`), the Tasks, Changes, Agents and Queue tabs with the collapsed row (`ComposerDockStatus.tsx`), the Goal and Workflow line, the Queue paused notice, needs you (approval, question, usage limit, cache review), which takes the whole dock, and picking a project on a new chat; the other notices still use their old surfaces. Queueing a message opens the Queue tab, so Steer, Edit and Delete stay one click away. It replaces the floating capsule row and the separate panels above the composer (`ComposerCapsule.tsx`), and is SpaceVibe's signature for quick looks.

**The Dock Rule.** What is about the message you are about to send, or about what the agent is doing now, opens in the dock. Anything else keeps its surface:

| Opens in the dock                                                                               | Keeps its own surface                                                  |
| ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Tasks, Changes, Agents, Queue                                                                   | Settings: its pages                                                    |
| Workflow and Goal, as one fixed line above the tabs                                             | Row and context menus: anchored to their trigger                       |
| Approval, the agent's question, usage limit, cache review                                       | Search (⌘K, ⌘P): its palette, under the Palette Rule                   |
| Thread notices: reconnecting, branch mismatch, expired sidechat, blocked handoff, composer tips | Destructive confirms and multi-step forms: a dialog on the main column |
| Picking a project before the first send (New Project Rule)                                      | Plans, diffs and files: the right panel                                |
|                                                                                                 | Toasts: the Island Rule                                                |

- **Shape.** The dock is part of the composer card, not a card above it: an inset block on the field fill, 8px radius, 8px from the card's edges, 12px above the input. No border, no divider. The input stays flat on the card, so a composer with nothing docked looks exactly like today's empty composer and the landing does not change.
- **One at a time.** Needs you (approval, then question, then usage limit, then cache review) opens on its own and takes the whole dock; otherwise the status tabs show. A notice is one dismissible line at the top of the dock.
- **Search stays out.** ⌘K and ⌘P never open in the dock. Why: search needs room for many rows of results, and the dock shares its height with the input (owner, 2026-12-18).
- **Goal and Workflow.** One fixed line above the tabs, not tabs: they hold for the whole thread, so they stay visible whichever tab is open (owner, 2026-12-18).
- **Status tabs.** A tab shows only while it has content. The selected tab sits on the open-item fill; the header's right side shows the tab's count (`1/3`, `2`) and the open-in-sidebar button. Collapsed, the dock is one row: the running task with its count, then the other tabs' counts.
- **Task rows.** Status is the glyph alone: a muted check for done, the working colour spinner for running, a hollow circle for pending. No step numbers, no strikethrough, no status words, no square checkboxes (the agent sets the state, not the user). The running row is 500 weight on the open-item fill.
- **Colour.** The accent marks only the primary action, the selected option and focus; "Recommended" and the running state do not take it. Send stays neutral while the input is empty.
- **Scroll.** Opening, growing or closing the dock follows the transcript rules: a reader at the bottom stays there, a reader scrolled up is not pulled down.
- **Height.** At most half the chat column and never over 504px, with a 240px floor (a command and its four choices), so the conversation stays readable above it in a short window or with the terminal open (the half and the floor are implementation values, not confirmed by the owner). Longer content scrolls inside the dock; approval choices and a question's Cancel row stay pinned at its bottom edge.
- **Landing.** The input never moves when the dock opens: the dock takes its room from above and pushes the heading up (owner, 2026-12-22). In a short window the dock gets shorter and scrolls, so the heading stays visible; only when it would fall under 170px (implementation value), in a window below the desktop minimum, does the input move down. The suggestion list above the composer closes while the picker is open, so the dock sits right under the heading. `apps/web/src/components/chat/landingDockAnchor.ts` does this.

### States

Each state restyles a component the app already has; none removes one. Drawn in the 2026-12-15 mocks; the interrupted banner's light red above is the one part known not to be built.

| State                 | Main column                                                                                                                                                                   | Sidebar row                                 |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| Running               | "Working for 1m 12s" with a spinner, then work rows; Stop replaces send in place; Commit disabled                                                                             | Spinner                                     |
| Waiting for approval  | The approval takes the whole composer dock: prompt and tool name, `1/N` counter, the command, four stacked choices with a description and keys 1–4                            | Shield, needs-you colour                    |
| Waiting for an answer | The question takes the whole composer dock: options with number chips, "Recommended", `‹ 1 of 2 ›`, key hints, Cancel; the composer stays with "Type your answer to continue" | `message-circle-question`, needs-you colour |
| Interrupted           | Inline error banner "Task interrupted" with Show details, copy, Continue task, Change model and dismiss                                                                       | No glyph                                    |

### Open before building

Every question the 2026-12-13 mocks left open was settled on 2026-12-14, and the mock pass ended on 2026-12-15 (D73). What a build takes as its reference:

- The frame follows the six v3 screens: "SpaceVibe Workspace v3 - Done", "- Light", "- Running", "- Approval", "- Question" and "- Interrupted". They carry the sidebar decisions (D21 glyphs, D43–D47, D49, D50) and back and forward.
- The older "SpaceVibe Workspace v3 · Environment" screen is the reference for the Environment pane only (D34). Its sidebar, top bar, terminal and status glyphs predate those decisions, so no build takes frame detail from it.

## Inferred, not decided

Measured from current usage and adopted where one usage dominated; the owner has not confirmed these (2026-12-12). Change or drop a line by owner decision.

- Default-Tracking Rule: 0 for UI text, `tracking-tight` for headings of 20px and up, spaced-out `font-mono` codes.
- Sentence-Case Rule, including the Title Case escape for `desktop.json` and the no-`uppercase` line.
- Toast Voice Rule, and the three uses of "…" in the Ellipsis Rule.
- End-Truncation Rule, including the file-path escape.
- Skeleton-or-Spinner Rule and the `shimmer` class for agent work.
- Distinct-Steps Rule, the Settings pages section (seven-entry threshold for group labels, one width for selects in a card, icons all or none on segmented controls, the badge line, the naming line), the shortcut line under Icon buttons, the padding clause of the No-Divider Rule, and the four rules in 7. Redesigning a screen: taken from the shipped settings code and from what a 2026-12-12 settings mock lost against it.
- Section 8 phrases and prompts, which only restate the rules above (2026-12-13).

## For code changes

Use the primitives in `apps/web/src/components/ui/` by `variant` and `size`, and extend them with a variant before writing a new one. Authorization, reuse and test rules for UI work live in [AGENTS.md](AGENTS.md).
