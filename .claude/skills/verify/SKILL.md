---
name: verify
description: Launch an isolated SpaceVibe instance (server and web, scratch data) to check UI behavior, real provider sessions, hub threads and the Library panel. Also holds the mock kit, which gives an HTML mock the app's real tokens, icons and Before screenshots and measures the result. Use for runtime checks of a UI change and when building or reviewing a mock. It does not by itself authorize starting a server.
---

# Verify: run SpaceVibe locally for runtime verification

How to launch an isolated SpaceVibe instance (server + web) to observe UI changes, without touching `~/.spacevibe` or the default dev ports.

## Launch

```bash
# 1. Server (from the directory you want as the workspace/project cwd):
SPACEVIBE_HOME=<scratch>/spacevibe-home \
SPACEVIBE_DOCUMENTS_DIR=<scratch>/spacevibe-home/Documents/SpaceVibe \
SPACEVIBE_PORT=3899 SPACEVIBE_MODE=web SPACEVIBE_NO_BROWSER=1 \
VITE_DEV_SERVER_URL=http://localhost:5899 \
bun <repo>/apps/server/src/index.ts &

# 2. Web (vite dev):
cd <repo>/apps/web && PORT=5899 VITE_WS_URL=ws://localhost:3899 bun run dev &
```

Then open http://localhost:5899/.

## Gotchas

- Preflight the ports before launching: run `lsof -nP -iTCP:<port> -sTCP:LISTEN` on both the server and web ports (check IPv4 and IPv6 listeners — a `:::port` entry collides even when `127.0.0.1` looks free). If you use `scripts/dev-runner.ts dev`, read its dry-run output for the real port map first.
- Set `SPACEVIBE_DOCUMENTS_DIR` with `SPACEVIBE_HOME`. Chats without a project, Studio and hub folders live in `~/Documents/SpaceVibe` by default, which `SPACEVIBE_HOME` does not move: an instance without it writes into the owner's real Documents folder. `start-instance.sh` sets it inside the scratch home.
- `SPACEVIBE_AUTH_TOKEN` is inherited from the launching shell: a server started with it set requires auth the web client does not have, which produces a healthy-but-disconnected UI. Unset it in the isolated test process only — never strip it from production policy.
- `VITE_DEV_SERVER_URL` on the **server** is required — without it the WS handshake from the vite origin is rejected with 403 (see `apps/server/src/trustedOrigins.ts`).
- `VITE_WS_URL` on the **web** side tells the app where the WS server lives (`apps/web/src/wsTransport.ts`).
- Default ports are 3773 (server) / 5733 (web), with no automatic per-checkout offset. The dev runner uses an explicit `SPACEVIBE_PORT_OFFSET` or derives an offset from `SPACEVIBE_DEV_INSTANCE` when supplied — pick explicit distinct ports and confirm the dry-run output to avoid colliding with a running dev instance.
- Add a disposable git workspace through the sidebar's **Projects → Add project**
  button and enter its absolute folder path. If New project in the composer
  picker does not open the dialog, use this sidebar entry point instead.
- To see diffs: select a git workspace with uncommitted changes, then click the **+N −N** toggle in the top-right chat header — it opens the DiffPanel (working-tree diff). No project/thread needed.
- Server tests: don't run the suite from a checkout under `/private/tmp` — `localImageRoute.test.ts` fails there (its "outside the workspace" fixture lands in an allowed temp root). It passes from a normal checkout and on CI.

## Playwright driving

Chrome extension may be unavailable; `playwright` is a devDependency of `apps/web` — import it by absolute path from `apps/web/node_modules/playwright/index.mjs` in a scratch script.

## Mock kit (UI mocks)

`mock-kit/` gives a mock the real app's tokens, icons and Before screenshots instead of hand copies. Run every script from the repo root.

```bash
K=.claude/skills/verify/mock-kit
$K/start-instance.sh mymock [--provider-home <demo HOME>]   # prints url=http://localhost:59xx/
node $K/extract-tokens.mjs --url <url> --out <mock>/tokens.generated.css   # computed tokens, dark + light
node $K/extract-icons.mjs --url <url> --out <mock>/icons.json [--ui CheckIcon,FolderIcon]
node $K/capture.mjs --url <url> --steps <mock>/before-steps.mjs --out <mock>/before \
  [--themes dark,light] [--sizes compact,regular,wide] [--redact <demo HOME>]
$K/stop-instance.sh mymock

# build and check the mock itself
node $K/build-mock.mjs --css <mock>/src/tokens.generated.css,$K/base/alias.css,$K/base/onboarding.css,<mock>/src/<name>.css \
  --js $K/base/helpers.js,<mock>/src/<name>.js --icons <mock>/src/icons.json --out <mock>/index.html
bash ~/.claude/scripts/check-mock-shell.sh <mock>/index.html
node $K/shot-mock.mjs --file <mock>/index.html --out <dir> --measure [--rows ".arow"] "" "size=compact&state=fix"
```

- Keep every source of a mock in `specs/<mock>/`: `src/` (generated tokens, `icons.json`, the mock's own CSS and JS), a `build.sh` holding the `build-mock.mjs` line, `before/` and `index.html`. `specs/` is gitignored, so it stays local but survives a reboot; never keep mock sources in `/tmp`. Example: `specs/onboarding-agents-mock/`.
- `base/` is shared by every mock: `alias.css` (short names for real tokens), `onboarding.css` (the onboarding dialog frame, button tiers `.btn.solid` / `.tint` / `.neutral` / `.ghost`, `.sm` = 28px), `helpers.js` (icon helper `I`, `ic`, the SpaceVibe mark, providers in app order, sample projects). Extend them rather than copying into a mock.
- `shot-mock.mjs --measure` prints each button's size and edges, the height and right edge of each `--rows` match, and every box whose content overflows (`scrolls`, `ellipsis` or `CLIPS`). Any `CLIPS` is a bug. Reviewers reuse it instead of writing their own probe.
- `start-instance.sh` picks the first free port pair in 3900-3999 / 5900-5999, uses a scratch `SPACEVIBE_HOME` (with `SPACEVIBE_DOCUMENTS_DIR` inside it), drops `SPACEVIBE_AUTH_TOKEN`, and refuses a name that is already running. `stop-instance.sh` kills only the ports recorded for that name.
- A steps file holds the surface-specific clicks; see `mock-kit/examples/onboarding-steps.mjs`. Follow what is on screen rather than a fixed list: the onboarding import step drops out before the user reaches it when the scan finds nothing. Set `ONBOARDING_IMPORT=skip` to press Not now instead of importing.
- `capture.mjs` parks the pointer in the corner before each shot (no hover looks; `shot(name, wait, { hover: true })` keeps it for a tooltip), hides toasts and rewrites `/Users/<name>` and `/home/<name>` to `~`. Screens that list real projects still show real names unless `--provider-home` points at demo data; keep Before shots out of git.
- `--provider-home` makes agent detection run the installed CLIs with a demo HOME. A CLI that is signed in only in the real HOME may open its own sign-in window; close it, do not sign in. Antigravity probes no longer do this: they use `agy models` and `agy usage`, which only report that sign-in is needed.
- A demo HOME is a scratch directory whose `.claude`, `.codex` and project folders are symlinks into demo data. Claude reads as connected when the instance runs with a fake, non-empty `ANTHROPIC_API_KEY`. Demo Claude transcripts fail the SDK's session validation, so the import happy path cannot be captured from demo data.

### App facts a mock gets wrong

Read these before drawing; each one cost a search or a review round.

- Headings use the UI font at weight 500; there is no display face. `build-mock.mjs` adds the Google Fonts sheet from `apps/web/index.html`, which carries only the theme alternates, so do not look for a font file.
- List rows are 28px (`--control-height-sm`) with `--radius-menu-item` (8px). The onboarding card is `ONBOARDING_CARD_CLASS_NAME` in `apps/web/src/onboarding/OnboardingScreen.tsx`: `--radius-card` (16px), 4px padding, 1px ring.
- The onboarding primary button has `min-w-42` (168px), so it keeps one width on every step. Accent fills only that button; per-row actions are outline or ghost `sm`.
- Provider order and names come from `packages/shared/src/providerMetadata.ts`; logos come from `extract-icons.mjs`, never by hand.

### Before the first review

Run this pass yourself; on the 2026-12-12 agents mock it would have caught four of the five round-one blockers.

1. Walk the owner's request or complaint point by point and name where the render answers each one.
2. Shoot the compact size with worst-case data through `shot-mock.mjs --measure`: no `CLIPS`, no row taller than its token, every right-column item on one edge.
3. The primary button keeps its width and place across steps and states.
4. Each empty state has exactly one next step.

## Real provider verification

- Use an installed, authorized provider/model, selected explicitly in the UI.
  Wait for model discovery to resolve before sending; a new composer can briefly
  display loading placeholders or default to a different model than expected.
- A real UI-initiated turn exercises the browser WebSocket transport and provider
  gateway. Keep mechanical tool coverage separate from behavioral feature tests.
- Do not manufacture aged/stale or high-volume cap evidence by mutating a live
  database. Use authorized fixtures or report those coverage gaps explicitly.

## Hubs-web testing (hub panel, hub threads, library)

- For the Library panel itself (creating a hub from the console, adding files,
  history, remote push), read [library-panel.md](library-panel.md).
- There is no UI path to open a chat inside an unconfigured hub (the hub row
  only expands; "New thread" on the threads surface opens Create project). To get
  a hub thread, register a client-side draft in DevTools console:
  `(await import('/src/composerDraftStore.ts')).useComposerDraftStore.getState()
.registerDraftThread('<uuid>', {projectId:'<realProjectId>', entryPoint:'chat',
createdAt:new Date().toISOString(), envMode:'local'})`.
  Read the real projectId from `useStore.getState().projects` — do not type it
  from notes; a mistyped id resolves to no project, `isGroupContainer` stays
  false, and the Hub/Library header toggles silently disappear. Repoint a wrong
  id with `setDraftThreadContext(threadId, {projectId})`.
- For navigation that must keep drafts alive, use
  `(await import('/src/appNavigation.ts')).appHistory.push('/<threadId>')`.
  Typing a URL in the address bar is a full reload: drafts are lost and any id
  not in `useStore.threads`/`draftThreadsByThreadId` bounces to a fresh chat via
  createFreshChat. Coordinator/agent threads are not in `threads`, so their
  URLs are not deep-linkable after reload — use in-session nav or a draft.
- Store/logic probes (DevTools console via cmd+alt+j):
  `useStore.getState()` from `/src/store.ts` (threads, projects,
  sidebarThreadSummaryById, threadsHydrated); `/src/workspacePathsStore.ts`
  (groupsWorkspaceRoot); `/src/lib/groupProjects.ts` (isGroupContainerProject);
  `/src/storeSelectors.ts` (createProjectSelector). Settings live in
  `localStorage['spacevibe:app-settings:v1']` (e.g. showGroupsSection).
- Library panel refresh: the library root is
  `<SPACEVIBE_HOME>/dev/project-context/<projectId>/library`; `library.list` uses
  fs.readdir, so files/dirs created on disk appear without UI actions. Refresh
  is triggered by the window `focus` event.
- GroupSettingsDialog saves without provider credentials (falls back to
  codex/gpt-5-codex) and creates the coordinator thread server-side; the
  coordinator's first turn then errors "Codex CLI is not installed" — expected
  in a no-credential env, not a config failure.
