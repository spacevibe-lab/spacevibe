import { desktopFlavorFromProtocol } from "@spacevibe/shared/betaFeatures";
import type { SpaceVibeDesktopFlavor } from "@spacevibe/shared/desktopIdentity";
import { useSyncExternalStore } from "react";

/**
 * Whether the switches for work in progress (the workspace redesign, the outcome-first chat) can
 * turn on: in dev builds and in the local Canary app, which the owner uses to try `main`. Stable and
 * Beta keep them off whatever the stored flag says.
 */
export function areDevSwitchesAvailable(
  isDev: boolean,
  flavor: SpaceVibeDesktopFlavor | "unknown",
): boolean {
  return isDev || flavor === "canary";
}

// The desktop serves the app from its own scheme (`spacevibe-canary:` for Canary), the same signal
// betaFeatures.ts reads; tests and plain web hosts resolve to "unknown".
const HOST_FLAVOR = desktopFlavorFromProtocol(
  typeof window === "undefined" ? undefined : window.location?.protocol,
  import.meta.env.DEV,
);

export const IS_CANARY_DESKTOP = HOST_FLAVOR === "canary";

export const DEV_SWITCHES_AVAILABLE = areDevSwitchesAvailable(import.meta.env.DEV, HOST_FLAVOR);

export type FeatureFlag =
  | {
      id: "trigger-action-failed-toasts";
      kind: "action";
      label: string;
      description: string;
    }
  | {
      id: ToggleFeatureFlagId;
      kind: "toggle";
      label: string;
      description: string;
      defaultEnabled: boolean;
    };

export type ToggleFeatureFlagId =
  | "persist-action-failed-debug-toasts"
  | "pin-git-progress-toast-preview"
  | "show-debug-task-banner"
  | "chat-outcome-first"
  | "workspace-tokens"
  | "workspace-top-bar"
  | "workspace-right-panel"
  | "workspace-diff-pane"
  | "workspace-sidebar"
  | "workspace-model-menu"
  | "workspace-composer";

type FeatureFlagState = Record<ToggleFeatureFlagId, boolean>;

const FEATURE_FLAG_STORAGE_KEY = "spacevibe:feature-flags";

const DEFAULT_FEATURE_FLAG_STATE: FeatureFlagState = {
  "persist-action-failed-debug-toasts": false,
  "pin-git-progress-toast-preview": false,
  "show-debug-task-banner": false,
  "chat-outcome-first": false,
  "workspace-tokens": false,
  "workspace-top-bar": false,
  "workspace-right-panel": false,
  "workspace-diff-pane": false,
  "workspace-sidebar": false,
  "workspace-model-menu": false,
  "workspace-composer": false,
};

export const FEATURE_FLAGS: readonly FeatureFlag[] = [
  {
    id: "trigger-action-failed-toasts",
    kind: "action",
    label: "Trigger action failed toasts",
    description: "Show stacked Git action failure toasts for local UI testing.",
  },
  {
    id: "persist-action-failed-debug-toasts",
    kind: "toggle",
    label: "Keep debug error toasts open",
    description: "Disable auto-dismiss for locally triggered error toasts.",
    defaultEnabled: DEFAULT_FEATURE_FLAG_STATE["persist-action-failed-debug-toasts"],
  },
  {
    id: "pin-git-progress-toast-preview",
    kind: "toggle",
    label: "Pin git progress toast",
    description: "Keep a looping git progress toast visible for styling.",
    defaultEnabled: DEFAULT_FEATURE_FLAG_STATE["pin-git-progress-toast-preview"],
  },
  {
    id: "show-debug-task-banner",
    kind: "toggle",
    label: "Show debug task banner",
    description: "Render a local sample active task banner for UI testing.",
    defaultEnabled: DEFAULT_FEATURE_FLAG_STATE["show-debug-task-banner"],
  },
  {
    id: "chat-outcome-first",
    kind: "toggle",
    label: "Outcome-first chat",
    description:
      "Lead each turn with what changed and whether checks passed. Dev and Canary builds only.",
    defaultEnabled: DEFAULT_FEATURE_FLAG_STATE["chat-outcome-first"],
  },
  {
    id: "workspace-tokens",
    kind: "toggle",
    label: "Workspace redesign tokens",
    description:
      "Dark colours and the 8, 12, 16 radius scale from the workspace redesign. Dev and Canary builds only.",
    defaultEnabled: DEFAULT_FEATURE_FLAG_STATE["workspace-tokens"],
  },
  {
    id: "workspace-top-bar",
    kind: "toggle",
    label: "Workspace redesign top bar",
    description:
      "Title or lineage row, Git split button, terminal and right panel toggles. Dev and Canary builds only.",
    defaultEnabled: DEFAULT_FEATURE_FLAG_STATE["workspace-top-bar"],
  },
  {
    id: "workspace-right-panel",
    kind: "toggle",
    label: "Workspace redesign right panel",
    description:
      "Environment, Design, Hub and Library as right panel tabs instead of header toggles. Dev and Canary builds only.",
    defaultEnabled: DEFAULT_FEATURE_FLAG_STATE["workspace-right-panel"],
  },
  {
    id: "workspace-diff-pane",
    kind: "toggle",
    label: "Workspace Diff pane",
    description:
      "Redesigned Diff pane inside the right panel: one source menu, summary row and unified code. Dev and Canary builds only.",
    defaultEnabled: DEFAULT_FEATURE_FLAG_STATE["workspace-diff-pane"],
  },
  {
    id: "workspace-sidebar",
    kind: "toggle",
    label: "Workspace redesign sidebar",
    description:
      "Search field, view row, two-line thread rows with status glyphs and footer navigation. Dev and Canary builds only.",
    defaultEnabled: DEFAULT_FEATURE_FLAG_STATE["workspace-sidebar"],
  },
  {
    id: "workspace-model-menu",
    kind: "toggle",
    label: "Workspace redesign model menu",
    description:
      "Agent rail, two-column model tiles and a segmented effort bar in the composer model menu. Dev and Canary builds only.",
    defaultEnabled: DEFAULT_FEATURE_FLAG_STATE["workspace-model-menu"],
  },
  {
    id: "workspace-composer",
    kind: "toggle",
    label: "Workspace redesign composer",
    description:
      "Tile controls, square send, context tiles under the card and the redesigned + menu. Dev and Canary builds only.",
    defaultEnabled: DEFAULT_FEATURE_FLAG_STATE["workspace-composer"],
  },
];

const listeners = new Set<() => void>();
let memoryState = DEFAULT_FEATURE_FLAG_STATE;
let cachedRawFeatureFlagState: string | null | undefined;
let cachedFeatureFlagState = DEFAULT_FEATURE_FLAG_STATE;

function canUseLocalStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function normalizeFeatureFlagState(value: unknown): FeatureFlagState {
  if (!value || typeof value !== "object") {
    return DEFAULT_FEATURE_FLAG_STATE;
  }

  const record = value as Partial<Record<ToggleFeatureFlagId, unknown>>;
  return {
    "persist-action-failed-debug-toasts":
      typeof record["persist-action-failed-debug-toasts"] === "boolean"
        ? record["persist-action-failed-debug-toasts"]
        : DEFAULT_FEATURE_FLAG_STATE["persist-action-failed-debug-toasts"],
    "pin-git-progress-toast-preview":
      typeof record["pin-git-progress-toast-preview"] === "boolean"
        ? record["pin-git-progress-toast-preview"]
        : DEFAULT_FEATURE_FLAG_STATE["pin-git-progress-toast-preview"],
    "show-debug-task-banner":
      typeof record["show-debug-task-banner"] === "boolean"
        ? record["show-debug-task-banner"]
        : DEFAULT_FEATURE_FLAG_STATE["show-debug-task-banner"],
    "chat-outcome-first":
      typeof record["chat-outcome-first"] === "boolean"
        ? record["chat-outcome-first"]
        : DEFAULT_FEATURE_FLAG_STATE["chat-outcome-first"],
    "workspace-tokens":
      typeof record["workspace-tokens"] === "boolean"
        ? record["workspace-tokens"]
        : DEFAULT_FEATURE_FLAG_STATE["workspace-tokens"],
    "workspace-top-bar":
      typeof record["workspace-top-bar"] === "boolean"
        ? record["workspace-top-bar"]
        : DEFAULT_FEATURE_FLAG_STATE["workspace-top-bar"],
    "workspace-right-panel":
      typeof record["workspace-right-panel"] === "boolean"
        ? record["workspace-right-panel"]
        : DEFAULT_FEATURE_FLAG_STATE["workspace-right-panel"],
    "workspace-diff-pane":
      typeof record["workspace-diff-pane"] === "boolean"
        ? record["workspace-diff-pane"]
        : DEFAULT_FEATURE_FLAG_STATE["workspace-diff-pane"],
    "workspace-sidebar":
      typeof record["workspace-sidebar"] === "boolean"
        ? record["workspace-sidebar"]
        : DEFAULT_FEATURE_FLAG_STATE["workspace-sidebar"],
    "workspace-model-menu":
      typeof record["workspace-model-menu"] === "boolean"
        ? record["workspace-model-menu"]
        : DEFAULT_FEATURE_FLAG_STATE["workspace-model-menu"],
    "workspace-composer":
      typeof record["workspace-composer"] === "boolean"
        ? record["workspace-composer"]
        : DEFAULT_FEATURE_FLAG_STATE["workspace-composer"],
  };
}

function readFeatureFlagState(): FeatureFlagState {
  if (!canUseLocalStorage()) {
    return memoryState;
  }

  try {
    const raw = window.localStorage.getItem(FEATURE_FLAG_STORAGE_KEY);
    if (raw === cachedRawFeatureFlagState) {
      return cachedFeatureFlagState;
    }

    const nextState = normalizeFeatureFlagState(raw ? JSON.parse(raw) : null);
    cachedRawFeatureFlagState = raw;
    cachedFeatureFlagState = nextState;
    return nextState;
  } catch {
    // Do not cache a raw value whose parse/read failed. Otherwise a later read of
    // that same value would match the cache key and resurrect the previous state.
    cachedRawFeatureFlagState = undefined;
    cachedFeatureFlagState = DEFAULT_FEATURE_FLAG_STATE;
    return DEFAULT_FEATURE_FLAG_STATE;
  }
}

function writeFeatureFlagState(state: FeatureFlagState): void {
  memoryState = state;

  if (canUseLocalStorage()) {
    try {
      const raw = JSON.stringify(state);
      window.localStorage.setItem(FEATURE_FLAG_STORAGE_KEY, raw);
      cachedRawFeatureFlagState = raw;
      cachedFeatureFlagState = state;
    } catch {
      // Local feature flags are best-effort developer tools.
    }
  }

  for (const listener of listeners) {
    listener();
  }
}

export function subscribeFeatureFlags(listener: () => void): () => void {
  listeners.add(listener);

  if (typeof window === "undefined") {
    return () => {
      listeners.delete(listener);
    };
  }

  const onStorage = (event: StorageEvent) => {
    if (event.key === FEATURE_FLAG_STORAGE_KEY) {
      listener();
    }
  };

  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function setFeatureFlagEnabled(id: ToggleFeatureFlagId, enabled: boolean): void {
  writeFeatureFlagState({
    ...readFeatureFlagState(),
    [id]: enabled,
  });
}

export function useFeatureFlags(): FeatureFlagState {
  return useSyncExternalStore(
    subscribeFeatureFlags,
    readFeatureFlagState,
    () => DEFAULT_FEATURE_FLAG_STATE,
  );
}

/**
 * The outcome-first chat transcript is built behind this switch. It is off
 * outside dev and Canary builds whatever the stored flag says, so Stable and Beta keep
 * the current transcript until the cut-over removes the switch.
 */
export function isChatOutcomeFirstEnabled(
  values: Pick<FeatureFlagState, "chat-outcome-first">,
  isDev: boolean = DEV_SWITCHES_AVAILABLE,
): boolean {
  return isDev && values["chat-outcome-first"];
}

export function useChatOutcomeFirstEnabled(): boolean {
  return isChatOutcomeFirstEnabled(useFeatureFlags());
}

/** Non-hook read for places outside React render (settings search filters). */
export function readChatOutcomeFirstEnabled(): boolean {
  return isChatOutcomeFirstEnabled(readFeatureFlagState());
}

/**
 * The workspace redesign's dark tokens and radius scale (DESIGN.md section 9) are built behind
 * this switch. Like `chat-outcome-first`, it is off outside dev and Canary builds whatever the stored flag
 * says, so Stable and Beta keep the shipped tokens until the cut-over removes the switch.
 */
export function isWorkspaceTokensEnabled(
  values: Pick<FeatureFlagState, "workspace-tokens">,
  isDev: boolean = DEV_SWITCHES_AVAILABLE,
): boolean {
  return isDev && values["workspace-tokens"];
}

export function useWorkspaceTokensEnabled(): boolean {
  return isWorkspaceTokensEnabled(useFeatureFlags());
}

/** Non-hook read for the theme applier, which runs outside React render. */
export function readWorkspaceTokensEnabled(): boolean {
  return isWorkspaceTokensEnabled(readFeatureFlagState());
}

/**
 * The workspace redesign's top bar (DESIGN.md section 9) is built behind this switch, off
 * outside dev and Canary builds whatever the stored flag says.
 */
export function isWorkspaceTopBarEnabled(
  values: Pick<FeatureFlagState, "workspace-top-bar">,
  isDev: boolean = DEV_SWITCHES_AVAILABLE,
): boolean {
  return isDev && values["workspace-top-bar"];
}

export function useWorkspaceTopBarEnabled(): boolean {
  return isWorkspaceTopBarEnabled(useFeatureFlags());
}

/** Non-hook read for settings defaults, which resolve outside React render. */
export function readWorkspaceTopBarEnabled(): boolean {
  return isWorkspaceTopBarEnabled(readFeatureFlagState());
}

/**
 * The workspace redesign's right panel tabs (DESIGN.md section 9) are built behind this switch,
 * off outside dev and Canary builds whatever the stored flag says.
 */
export function isWorkspaceRightPanelEnabled(
  values: Pick<FeatureFlagState, "workspace-right-panel">,
  isDev: boolean = DEV_SWITCHES_AVAILABLE,
): boolean {
  return isDev && values["workspace-right-panel"];
}

export function useWorkspaceRightPanelEnabled(): boolean {
  return isWorkspaceRightPanelEnabled(useFeatureFlags());
}

/** Non-hook read for the dock store's rehydrate, which runs outside React render. */
export function readWorkspaceRightPanelEnabled(): boolean {
  return isWorkspaceRightPanelEnabled(readFeatureFlagState());
}

/**
 * The workspace redesign's Diff pane inside the right panel is built behind this switch, off
 * outside dev and Canary builds whatever the stored flag says.
 */
export function isWorkspaceDiffPaneEnabled(
  values: Pick<FeatureFlagState, "workspace-diff-pane">,
  isDev: boolean = DEV_SWITCHES_AVAILABLE,
): boolean {
  return isDev && values["workspace-diff-pane"];
}

export function useWorkspaceDiffPaneEnabled(): boolean {
  return isWorkspaceDiffPaneEnabled(useFeatureFlags());
}

/** Non-hook read for code that runs outside React render. */
export function readWorkspaceDiffPaneEnabled(): boolean {
  return isWorkspaceDiffPaneEnabled(readFeatureFlagState());
}

/**
 * The workspace redesign's sidebar (DESIGN.md section 9) is built behind this switch, off
 * outside dev and Canary builds whatever the stored flag says.
 */
export function isWorkspaceSidebarEnabled(
  values: Pick<FeatureFlagState, "workspace-sidebar">,
  isDev: boolean = DEV_SWITCHES_AVAILABLE,
): boolean {
  return isDev && values["workspace-sidebar"];
}

export function useWorkspaceSidebarEnabled(): boolean {
  return isWorkspaceSidebarEnabled(useFeatureFlags());
}

/**
 * The workspace redesign's composer model menu is built behind this switch, off outside dev
 * and Canary builds whatever the stored flag says.
 */
export function isWorkspaceModelMenuEnabled(
  values: Pick<FeatureFlagState, "workspace-model-menu">,
  isDev: boolean = DEV_SWITCHES_AVAILABLE,
): boolean {
  return isDev && values["workspace-model-menu"];
}

export function useWorkspaceModelMenuEnabled(): boolean {
  return isWorkspaceModelMenuEnabled(useFeatureFlags());
}

/**
 * The workspace redesign's composer (DESIGN.md section 9) is built behind this switch, off
 * outside dev and Canary builds whatever the stored flag says.
 */
export function isWorkspaceComposerEnabled(
  values: Pick<FeatureFlagState, "workspace-composer">,
  isDev: boolean = DEV_SWITCHES_AVAILABLE,
): boolean {
  return isDev && values["workspace-composer"];
}

export function useWorkspaceComposerEnabled(): boolean {
  return isWorkspaceComposerEnabled(useFeatureFlags());
}
