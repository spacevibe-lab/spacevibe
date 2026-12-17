import { desktopFlavorFromProtocol } from "@spacevibe/shared/betaFeatures";
import type { SpaceVibeDesktopFlavor } from "@spacevibe/shared/desktopIdentity";
import { useSyncExternalStore } from "react";

/**
 * Whether the switches for work in progress and the local debug switches can turn on: in dev
 * builds and in the local Canary app, which the owner uses to try `main`. Stable and Beta keep them
 * off whatever the stored flag says. A work-in-progress switch goes away at its cut-over.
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
  | "in-app-confirm"
  | "new-project-picker"
  | "persist-action-failed-debug-toasts"
  | "pin-git-progress-toast-preview"
  | "show-debug-task-banner";

type FeatureFlagState = Record<ToggleFeatureFlagId, boolean>;

const FEATURE_FLAG_STORAGE_KEY = "spacevibe:feature-flags";

const DEFAULT_FEATURE_FLAG_STATE: FeatureFlagState = {
  "in-app-confirm": false,
  "new-project-picker": false,
  "persist-action-failed-debug-toasts": false,
  "pin-git-progress-toast-preview": false,
  "show-debug-task-banner": false,
};

export const FEATURE_FLAGS: readonly FeatureFlag[] = [
  {
    id: "trigger-action-failed-toasts",
    kind: "action",
    label: "Trigger action failed toasts",
    description: "Show stacked Git action failure toasts for local UI testing.",
  },
  {
    id: "in-app-confirm",
    kind: "toggle",
    label: "In-app confirm",
    description:
      "Confirms open in the app with a verb button and Cancel focus on destructive ones.",
    defaultEnabled: DEFAULT_FEATURE_FLAG_STATE["in-app-confirm"],
  },
  {
    id: "new-project-picker",
    kind: "toggle",
    label: "New project picker",
    description: "Pick a folder under the composer; the project is created on the first send.",
    defaultEnabled: DEFAULT_FEATURE_FLAG_STATE["new-project-picker"],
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
    "in-app-confirm":
      typeof record["in-app-confirm"] === "boolean"
        ? record["in-app-confirm"]
        : DEFAULT_FEATURE_FLAG_STATE["in-app-confirm"],
    "new-project-picker":
      typeof record["new-project-picker"] === "boolean"
        ? record["new-project-picker"]
        : DEFAULT_FEATURE_FLAG_STATE["new-project-picker"],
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

/** Reads a switch outside React; always false where the dev switches cannot turn on. */
export function isDevSwitchEnabled(id: ToggleFeatureFlagId): boolean {
  return DEV_SWITCHES_AVAILABLE && readFeatureFlagState()[id];
}

export function useFeatureFlags(): FeatureFlagState {
  return useSyncExternalStore(
    subscribeFeatureFlags,
    readFeatureFlagState,
    () => DEFAULT_FEATURE_FLAG_STATE,
  );
}
