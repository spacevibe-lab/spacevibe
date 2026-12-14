// FILE: betaFeatures.ts
// Purpose: The single list of features that ship in Beta but not in Stable.
// Layer: Shared contracts (consumed by desktop main, server, and web UI)

import {
  SPACEVIBE_BETA_BUNDLE_ID,
  SPACEVIBE_CANARY_BUNDLE_ID,
  SPACEVIBE_CUA_BUNDLE_ID,
  SPACEVIBE_DEVELOPMENT_BUNDLE_ID,
  SPACEVIBE_PRODUCTION_BUNDLE_ID,
  SPACEVIBE_REMOTE_BUNDLE_ID,
  type SpaceVibeDesktopFlavor,
} from "@spacevibe/shared/desktopIdentity";

/**
 * Features that ship only in non-Stable builds. Keep a feature out of Stable
 * by adding its key here; promote it by deleting the entry. A provider's key
 * is its ProviderKind. "groups" is Groups (below).
 */
export type BetaOnlyFeature = string;

/**
 * Hubs: the coordinator, its threads, the Hub panel and Library. Hidden on every host
 * (see HIDDEN_FEATURES).
 */
export const GROUPS_BETA_FEATURE = "groups";

/** Inbox (Stable and Beta): the Inbox page and its `stats.getRecap` RPC. */
export const INBOX_BETA_FEATURE = "inbox";

/**
 * Account-saved Inbox history (Stable and Beta): automatic private recap upload
 * to the account and the saved-recap RPCs.
 */
export const ACCOUNT_INBOX_BETA_FEATURE = "accountInbox";

/**
 * Audio trail (Stable and Beta): the chat message trail moves with the Mac's
 * audio output and/or the microphone, read by the AppSnap helper's `--audio-level` mode.
 */
export const AUDIO_TRAIL_BETA_FEATURE = "audio-trail";

/** Auto-fix CI (Stable and Beta): the PR menu checkbox, RPCs, and check watcher. */
export const PULL_REQUEST_AUTO_FIX_BETA_FEATURE = "pull-request-auto-fix";

/**
 * Inline visuals (Stable and Beta): the `spacevibe_show_visual` agent tool,
 * component-spec and sandboxed HTML transcript rows, and the document read.
 */
export const INLINE_VISUALS_BETA_FEATURE = "inline-visuals";

/**
 * Connectors (Stable and Beta): remote MCP servers the user signs in to from
 * Settings, proxied to supported provider sessions through the agent gateway.
 */
export const MCP_CONNECTORS_BETA_FEATURE = "mcp-connectors";

/**
 * Native editor (Stable and Beta): the Code OSS engine behind file, diff and
 * preview editing, its TypeScript language service and JavaScript debugger.
 */
export const NATIVE_EDITOR_BETA_FEATURE = "native-editor";

/**
 * Canvas (Stable and Beta): the design canvas destination, its chat cards and side pane, the
 * `canvas.*` RPCs, the `spacevibe_*canvas*` agent tools and the per-turn canvas context. Not a
 * flavor gate: the server unlocks it per signed-in account with SpaceVibe Pro (see
 * `apps/server/src/designCanvasAccess.ts`).
 */
export const DESIGN_CANVAS_BETA_FEATURE = "design-canvas";

export const SSH_HOSTS_BETA_FEATURE = "ssh-hosts";

export const BETA_ONLY_FEATURES: readonly BetaOnlyFeature[] = [];

/**
 * Features turned off on every host, Stable and Beta alike, while their code, migrations and
 * stored data stay so they can return. Each consumer's disabled path applies: the server
 * refuses the feature's APIs and background work, and the web hides its entry points and
 * the data it owns. There is no per-user switch. Hubs were hidden on 2026-12-14.
 */
export const HIDDEN_FEATURES: readonly BetaOnlyFeature[] = [GROUPS_BETA_FEATURE];

/**
 * Whether a Beta-only feature is on for this host. A hidden feature is off everywhere.
 * Otherwise only the Stable (production) desktop build turns Beta-only features off: Beta,
 * Remote, Cua, Canary, development and non-desktop hosts (flavor "unknown") keep them.
 */
export function isBetaFeatureEnabled(
  feature: BetaOnlyFeature,
  flavor: SpaceVibeDesktopFlavor | "unknown",
): boolean {
  if (HIDDEN_FEATURES.includes(feature)) return false;
  return !BETA_ONLY_FEATURES.includes(feature) || flavor !== "production";
}

/** Maps a desktop bundle id to its flavor; blank or unrecognized -> "unknown". */
export function desktopFlavorFromBundleId(
  bundleId: string | undefined,
): SpaceVibeDesktopFlavor | "unknown" {
  switch (bundleId?.trim()) {
    case SPACEVIBE_PRODUCTION_BUNDLE_ID:
      return "production";
    case SPACEVIBE_DEVELOPMENT_BUNDLE_ID:
      return "development";
    case SPACEVIBE_CANARY_BUNDLE_ID:
      return "canary";
    case SPACEVIBE_CUA_BUNDLE_ID:
      return "cua";
    case SPACEVIBE_REMOTE_BUNDLE_ID:
      return "remote";
    case SPACEVIBE_BETA_BUNDLE_ID:
      return "beta";
    default:
      return "unknown";
  }
}

/**
 * Maps the web app's own URL scheme to the hosting desktop's flavor. A Stable
 * build serves `spacevibe:` pages; a development build serves the same scheme, so
 * the caller passes whether this is a dev build. Anything else (http, missing
 * window) is "unknown".
 */
export function desktopFlavorFromProtocol(
  protocol: string | undefined,
  isDevBuild: boolean,
): SpaceVibeDesktopFlavor | "unknown" {
  switch (protocol) {
    case "spacevibe-remote:":
      return "remote";
    case "spacevibe-beta:":
      return "beta";
    case "spacevibe-canary:":
      return "canary";
    case "spacevibe-cua:":
      return "cua";
    case "spacevibe:":
      return isDevBuild ? "development" : "production";
    default:
      return "unknown";
  }
}

/** Deferred features retain their data but have no active consumers. */
export const HOST_SECRETS_SYNC_ENABLED = false;
