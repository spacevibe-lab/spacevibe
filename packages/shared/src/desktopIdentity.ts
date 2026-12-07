// FILE: desktopIdentity.ts
// Purpose: Defines the canonical desktop application identity across packaging and runtime.

export const SPACEVIBE_DESKTOP_SCHEME = "spacevibe";
export const SPACEVIBE_DESKTOP_ORIGIN = `${SPACEVIBE_DESKTOP_SCHEME}://app`;
export const SPACEVIBE_DESKTOP_ENTRY_URL = `${SPACEVIBE_DESKTOP_ORIGIN}/index.html`;
export const SPACEVIBE_DESKTOP_UPDATE_CHANNEL = "spacevibe";
export const SPACEVIBE_PRODUCTION_BUNDLE_ID = "dev.spacevibe.app";
export const SPACEVIBE_DEVELOPMENT_BUNDLE_ID = `${SPACEVIBE_PRODUCTION_BUNDLE_ID}.dev`;
export const SPACEVIBE_CANARY_BUNDLE_ID = `${SPACEVIBE_PRODUCTION_BUNDLE_ID}.canary`;
/** Display/setup identity of the GUI host; this value does not confer native authority. */
export const SPACEVIBE_DESKTOP_BUNDLE_ID_ENV = "SPACEVIBE_DESKTOP_BUNDLE_ID";
export const SPACEVIBE_CANARY_DESKTOP_SCHEME = "spacevibe-canary";
export const SPACEVIBE_CANARY_DESKTOP_ORIGIN = `${SPACEVIBE_CANARY_DESKTOP_SCHEME}://app`;
export const SPACEVIBE_CANARY_DESKTOP_ENTRY_URL = `${SPACEVIBE_CANARY_DESKTOP_ORIGIN}/index.html`;
export const SPACEVIBE_CUA_BUNDLE_ID = `${SPACEVIBE_PRODUCTION_BUNDLE_ID}.cua`;
export const SPACEVIBE_CUA_DESKTOP_SCHEME = "spacevibe-cua";
export const SPACEVIBE_CUA_DESKTOP_ORIGIN = `${SPACEVIBE_CUA_DESKTOP_SCHEME}://app`;
export const SPACEVIBE_CUA_DESKTOP_ENTRY_URL = `${SPACEVIBE_CUA_DESKTOP_ORIGIN}/index.html`;
export const SPACEVIBE_BETA_BUNDLE_ID = `${SPACEVIBE_PRODUCTION_BUNDLE_ID}.beta`;
export const SPACEVIBE_BETA_DESKTOP_SCHEME = "spacevibe-beta";
export const SPACEVIBE_BETA_DESKTOP_ORIGIN = `${SPACEVIBE_BETA_DESKTOP_SCHEME}://app`;
export const SPACEVIBE_BETA_DESKTOP_ENTRY_URL = `${SPACEVIBE_BETA_DESKTOP_ORIGIN}/index.html`;
export const SPACEVIBE_REMOTE_BUNDLE_ID = `${SPACEVIBE_PRODUCTION_BUNDLE_ID}.remote`;
export const SPACEVIBE_REMOTE_DESKTOP_SCHEME = "spacevibe-remote";
export const SPACEVIBE_REMOTE_DESKTOP_ORIGIN = `${SPACEVIBE_REMOTE_DESKTOP_SCHEME}://app`;
export const SPACEVIBE_REMOTE_DESKTOP_ENTRY_URL = `${SPACEVIBE_REMOTE_DESKTOP_ORIGIN}/index.html`;
export const SPACEVIBE_SOURCE_DESKTOP_BUILD_MARKER = "spacevibe-source-desktop-build-v2";
export const SPACEVIBE_DESKTOP_SMOKE_USER_DATA_ENV = "SPACEVIBE_DESKTOP_SMOKE_USER_DATA";

export type SpaceVibeDesktopFlavor =
  | "production"
  | "development"
  | "canary"
  | "cua"
  | "beta"
  | "remote";
export const SPACEVIBE_PACKAGED_DESKTOP_FLAVORS = [
  "production",
  "canary",
  "cua",
  "beta",
  "remote",
] as const;
export type SpaceVibePackagedDesktopFlavor = (typeof SPACEVIBE_PACKAGED_DESKTOP_FLAVORS)[number];

/**
 * electron-updater matches the update channel against the release tag's
 * prerelease identifier. Beta and Remote each follow their own lane;
 * neither may fall through to the Stable payload.
 *
 * The channel stays architecture-independent: electron-updater derives
 * `<channel>-linux[-arch]` (`spacevibe-linux.yml` for x64, `spacevibe-linux-arm64.yml`
 * for arm64), and the release pipeline publishes those names beside
 * electron-builder's `latest-linux[-arm64].yml`.
 */
export function desktopUpdateChannel(flavor: SpaceVibeDesktopFlavor): string {
  return flavor === "beta" || flavor === "remote" ? flavor : SPACEVIBE_DESKTOP_UPDATE_CHANNEL;
}

export interface SpaceVibeDesktopIdentity {
  readonly flavor: SpaceVibeDesktopFlavor;
  readonly displayName: string;
  readonly bundleId: string;
  readonly scheme: string;
  readonly origin: string;
  readonly entryUrl: string;
  readonly userDataDirectoryName: string;
  readonly defaultHomeDirectoryName: string;
  /** Hosted account service for this flavor, unless the operator explicitly overrides it. */
  readonly defaultAccountUrl?: string;
  readonly usesScriptedUpdates: boolean;
}

export function resolveSpaceVibeDesktopFlavor(input: {
  readonly isDevelopment: boolean;
  readonly requestedFlavor?: string | undefined;
  readonly allowDevelopmentOverride?: boolean | undefined;
}): SpaceVibeDesktopFlavor {
  const requestedFlavor = input.requestedFlavor?.trim().toLowerCase();
  if (requestedFlavor === "cua") {
    return "cua";
  }
  if (requestedFlavor === "canary") {
    return "canary";
  }
  if (requestedFlavor === "beta" || requestedFlavor === "remote") {
    return requestedFlavor;
  }
  if (
    requestedFlavor === "development" &&
    (input.isDevelopment || input.allowDevelopmentOverride === true)
  ) {
    return "development";
  }
  return input.isDevelopment ? "development" : "production";
}

/** Packaged identity is fixed when the artifact is staged, before it is signed. */
export function resolveSpaceVibeDesktopRuntimeFlavor(input: {
  readonly isPackaged: boolean;
  readonly isDevelopment: boolean;
  readonly packagedFlavor?: unknown;
  readonly requestedFlavor?: string | undefined;
  readonly allowDevelopmentOverride?: boolean | undefined;
}): SpaceVibeDesktopFlavor {
  if (input.isPackaged && input.packagedFlavor !== undefined) {
    const flavor = input.packagedFlavor;
    if (
      flavor === "production" ||
      flavor === "canary" ||
      flavor === "cua" ||
      flavor === "beta" ||
      flavor === "remote"
    ) {
      return flavor;
    }
    throw new Error("The packaged SpaceVibe desktop flavor is invalid. Rebuild the application.");
  }
  // Source launchers also use an app bundle on macOS. Their build marker keeps
  // the existing environment-based routing, while legacy packaged apps remain
  // Stable even when a developer shell happens to export a different flavor.
  if (input.isPackaged && input.allowDevelopmentOverride !== true) {
    return "production";
  }
  return resolveSpaceVibeDesktopFlavor(input);
}

export function canOverrideDesktopSmokeUserData(input: {
  readonly packagedFlavor?: unknown;
  readonly sourceBuildMarker?: string | undefined;
}): boolean {
  return (
    input.packagedFlavor === "cua" ||
    input.packagedFlavor === "beta" ||
    input.packagedFlavor === "remote" ||
    (input.packagedFlavor === undefined &&
      input.sourceBuildMarker === SPACEVIBE_SOURCE_DESKTOP_BUILD_MARKER)
  );
}

export function spacevibeDesktopIdentity(flavor: SpaceVibeDesktopFlavor): SpaceVibeDesktopIdentity {
  if (flavor === "cua") {
    return {
      flavor,
      displayName: "SpaceVibe Cua",
      bundleId: SPACEVIBE_CUA_BUNDLE_ID,
      scheme: SPACEVIBE_CUA_DESKTOP_SCHEME,
      origin: SPACEVIBE_CUA_DESKTOP_ORIGIN,
      entryUrl: SPACEVIBE_CUA_DESKTOP_ENTRY_URL,
      userDataDirectoryName: "spacevibe-cua",
      defaultHomeDirectoryName: ".spacevibe-cua",
      usesScriptedUpdates: true,
    };
  }
  if (flavor === "canary") {
    return {
      flavor,
      displayName: "SpaceVibe Canary",
      bundleId: SPACEVIBE_CANARY_BUNDLE_ID,
      scheme: SPACEVIBE_CANARY_DESKTOP_SCHEME,
      origin: SPACEVIBE_CANARY_DESKTOP_ORIGIN,
      entryUrl: SPACEVIBE_CANARY_DESKTOP_ENTRY_URL,
      userDataDirectoryName: "spacevibe-canary",
      defaultHomeDirectoryName: ".spacevibe-canary",
      usesScriptedUpdates: true,
    };
  }
  if (flavor === "beta") {
    return {
      flavor,
      displayName: "SpaceVibe Beta",
      bundleId: SPACEVIBE_BETA_BUNDLE_ID,
      scheme: SPACEVIBE_BETA_DESKTOP_SCHEME,
      origin: SPACEVIBE_BETA_DESKTOP_ORIGIN,
      entryUrl: SPACEVIBE_BETA_DESKTOP_ENTRY_URL,
      userDataDirectoryName: "spacevibe-beta",
      defaultHomeDirectoryName: ".spacevibe-beta",
      usesScriptedUpdates: false,
    };
  }
  if (flavor === "remote") {
    return {
      flavor,
      displayName: "SpaceVibe Remote",
      bundleId: SPACEVIBE_REMOTE_BUNDLE_ID,
      scheme: SPACEVIBE_REMOTE_DESKTOP_SCHEME,
      origin: SPACEVIBE_REMOTE_DESKTOP_ORIGIN,
      entryUrl: SPACEVIBE_REMOTE_DESKTOP_ENTRY_URL,
      userDataDirectoryName: "spacevibe-remote",
      defaultHomeDirectoryName: ".spacevibe-remote",
      defaultAccountUrl: "https://api.spacevibe.dev",
      usesScriptedUpdates: false,
    };
  }
  if (flavor === "development") {
    return {
      flavor,
      displayName: "SpaceVibe (Dev)",
      bundleId: SPACEVIBE_DEVELOPMENT_BUNDLE_ID,
      scheme: SPACEVIBE_DESKTOP_SCHEME,
      origin: SPACEVIBE_DESKTOP_ORIGIN,
      entryUrl: SPACEVIBE_DESKTOP_ENTRY_URL,
      userDataDirectoryName: "spacevibe-dev",
      defaultHomeDirectoryName: ".spacevibe-dev",
      usesScriptedUpdates: false,
    };
  }
  return {
    flavor,
    displayName: "SpaceVibe",
    bundleId: SPACEVIBE_PRODUCTION_BUNDLE_ID,
    scheme: SPACEVIBE_DESKTOP_SCHEME,
    origin: SPACEVIBE_DESKTOP_ORIGIN,
    entryUrl: SPACEVIBE_DESKTOP_ENTRY_URL,
    userDataDirectoryName: "spacevibe",
    defaultHomeDirectoryName: ".spacevibe",
    usesScriptedUpdates: false,
  };
}

/**
 * Source launches run an ad-hoc signed Electron copy. Sharing an installed
 * release's identifier makes macOS check that release's privacy grants against
 * the wrong signature, and the launcher's re-sign reset clears them, so source
 * copies of the separately installed Beta and Remote apps get their own.
 */
export function spacevibeSourceDesktopIdentity(
  identity: SpaceVibeDesktopIdentity,
): SpaceVibeDesktopIdentity {
  if (identity.flavor !== "beta" && identity.flavor !== "remote") return identity;
  return {
    ...identity,
    displayName: `${identity.displayName} (Source)`,
    bundleId: `${identity.bundleId}.source`,
  };
}
