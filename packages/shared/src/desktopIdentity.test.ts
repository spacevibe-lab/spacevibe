// Protects packaged app identity, immutable flavor routing and separate storage contracts.
import { describe, expect, it } from "vitest";

import {
  desktopUpdateChannel,
  resolveSpaceVibeDesktopFlavor,
  resolveSpaceVibeDesktopRuntimeFlavor,
  canOverrideDesktopSmokeUserData,
  SPACEVIBE_SOURCE_DESKTOP_BUILD_MARKER,
  SPACEVIBE_BETA_BUNDLE_ID,
  SPACEVIBE_BETA_DESKTOP_ENTRY_URL,
  SPACEVIBE_BETA_DESKTOP_ORIGIN,
  SPACEVIBE_CANARY_BUNDLE_ID,
  SPACEVIBE_CANARY_DESKTOP_ENTRY_URL,
  SPACEVIBE_CANARY_DESKTOP_ORIGIN,
  SPACEVIBE_CUA_BUNDLE_ID,
  SPACEVIBE_CUA_DESKTOP_ENTRY_URL,
  SPACEVIBE_CUA_DESKTOP_ORIGIN,
  SPACEVIBE_DESKTOP_ENTRY_URL,
  SPACEVIBE_DESKTOP_ORIGIN,
  SPACEVIBE_DESKTOP_UPDATE_CHANNEL,
  SPACEVIBE_DEVELOPMENT_BUNDLE_ID,
  SPACEVIBE_PRODUCTION_BUNDLE_ID,
  SPACEVIBE_REMOTE_BUNDLE_ID,
  spacevibeDesktopIdentity,
  spacevibeSourceDesktopIdentity,
} from "./desktopIdentity";

describe("desktopIdentity", () => {
  it("uses the exact canonical production and development bundle IDs", () => {
    expect(SPACEVIBE_PRODUCTION_BUNDLE_ID).toBe("dev.spacevibe.app");
    expect(SPACEVIBE_DEVELOPMENT_BUNDLE_ID).toBe("dev.spacevibe.app.dev");
    expect(spacevibeDesktopIdentity("production").bundleId).toBe(SPACEVIBE_PRODUCTION_BUNDLE_ID);
    expect(spacevibeDesktopIdentity("development").bundleId).toBe(SPACEVIBE_DEVELOPMENT_BUNDLE_ID);
  });

  it("keeps source Beta and Remote launches off the installed apps' privacy identity", () => {
    const remote = spacevibeSourceDesktopIdentity(spacevibeDesktopIdentity("remote"));
    expect(remote).toEqual({
      ...spacevibeDesktopIdentity("remote"),
      displayName: "SpaceVibe Remote (Source)",
      bundleId: `${SPACEVIBE_REMOTE_BUNDLE_ID}.source`,
    });
    expect(spacevibeSourceDesktopIdentity(spacevibeDesktopIdentity("beta")).bundleId).toBe(
      `${SPACEVIBE_BETA_BUNDLE_ID}.source`,
    );
    for (const flavor of ["development", "canary", "cua"] as const) {
      expect(spacevibeSourceDesktopIdentity(spacevibeDesktopIdentity(flavor))).toEqual(
        spacevibeDesktopIdentity(flavor),
      );
    }
  });

  it("uses the exact packaged renderer origin and entry URL", () => {
    expect(SPACEVIBE_DESKTOP_ORIGIN).toBe("spacevibe://app");
    expect(SPACEVIBE_DESKTOP_ENTRY_URL).toBe("spacevibe://app/index.html");
  });

  it("matches the beta update channel to prerelease tags and keeps spacevibe otherwise", () => {
    expect(desktopUpdateChannel("beta")).toBe("beta");
    expect(desktopUpdateChannel("remote")).toBe("remote");
    expect(desktopUpdateChannel("production")).toBe(SPACEVIBE_DESKTOP_UPDATE_CHANNEL);
    expect(desktopUpdateChannel("canary")).toBe(SPACEVIBE_DESKTOP_UPDATE_CHANNEL);
    expect(desktopUpdateChannel("development")).toBe(SPACEVIBE_DESKTOP_UPDATE_CHANNEL);
  });

  it("gives Canary a fully separate desktop identity and storage profile", () => {
    expect(SPACEVIBE_CANARY_BUNDLE_ID).toBe("dev.spacevibe.app.canary");
    expect(SPACEVIBE_CANARY_DESKTOP_ORIGIN).toBe("spacevibe-canary://app");
    expect(SPACEVIBE_CANARY_DESKTOP_ENTRY_URL).toBe("spacevibe-canary://app/index.html");
    expect(spacevibeDesktopIdentity("canary")).toEqual({
      flavor: "canary",
      displayName: "SpaceVibe Canary",
      bundleId: SPACEVIBE_CANARY_BUNDLE_ID,
      scheme: "spacevibe-canary",
      origin: SPACEVIBE_CANARY_DESKTOP_ORIGIN,
      entryUrl: SPACEVIBE_CANARY_DESKTOP_ENTRY_URL,
      userDataDirectoryName: "spacevibe-canary",
      defaultHomeDirectoryName: ".spacevibe-canary",
      usesScriptedUpdates: true,
    });
  });

  it("gives Cua a fully separate desktop identity and storage profile", () => {
    expect(SPACEVIBE_CUA_BUNDLE_ID).toBe("dev.spacevibe.app.cua");
    expect(SPACEVIBE_CUA_DESKTOP_ORIGIN).toBe("spacevibe-cua://app");
    expect(SPACEVIBE_CUA_DESKTOP_ENTRY_URL).toBe("spacevibe-cua://app/index.html");
    expect(spacevibeDesktopIdentity("cua")).toEqual({
      flavor: "cua",
      displayName: "SpaceVibe Cua",
      bundleId: SPACEVIBE_CUA_BUNDLE_ID,
      scheme: "spacevibe-cua",
      origin: SPACEVIBE_CUA_DESKTOP_ORIGIN,
      entryUrl: SPACEVIBE_CUA_DESKTOP_ENTRY_URL,
      userDataDirectoryName: "spacevibe-cua",
      defaultHomeDirectoryName: ".spacevibe-cua",
      usesScriptedUpdates: true,
    });
  });

  it("gives Beta a fully separate desktop identity and storage profile", () => {
    expect(SPACEVIBE_BETA_BUNDLE_ID).toBe("dev.spacevibe.app.beta");
    expect(SPACEVIBE_BETA_DESKTOP_ORIGIN).toBe("spacevibe-beta://app");
    expect(SPACEVIBE_BETA_DESKTOP_ENTRY_URL).toBe("spacevibe-beta://app/index.html");
    expect(spacevibeDesktopIdentity("beta")).toEqual({
      flavor: "beta",
      displayName: "SpaceVibe Beta",
      bundleId: SPACEVIBE_BETA_BUNDLE_ID,
      scheme: "spacevibe-beta",
      origin: SPACEVIBE_BETA_DESKTOP_ORIGIN,
      entryUrl: SPACEVIBE_BETA_DESKTOP_ENTRY_URL,
      userDataDirectoryName: "spacevibe-beta",
      defaultHomeDirectoryName: ".spacevibe-beta",
      usesScriptedUpdates: false,
    });
  });

  it("gives Remote its own app, account service, protocol, storage and updater identity", () => {
    expect(spacevibeDesktopIdentity("remote")).toEqual({
      flavor: "remote",
      displayName: "SpaceVibe Remote",
      bundleId: "dev.spacevibe.app.remote",
      scheme: "spacevibe-remote",
      origin: "spacevibe-remote://app",
      entryUrl: "spacevibe-remote://app/index.html",
      userDataDirectoryName: "spacevibe-remote",
      defaultHomeDirectoryName: ".spacevibe-remote",
      defaultAccountUrl: "https://api.spacevibe.dev",
      usesScriptedUpdates: false,
    });
    expect(SPACEVIBE_REMOTE_BUNDLE_ID).toBe("dev.spacevibe.app.remote");
    expect(resolveSpaceVibeDesktopFlavor({ isDevelopment: false, requestedFlavor: "remote" })).toBe(
      "remote",
    );
  });

  it("selects explicit source flavors without changing packaged Stable", () => {
    expect(resolveSpaceVibeDesktopFlavor({ isDevelopment: false })).toBe("production");
    expect(resolveSpaceVibeDesktopFlavor({ isDevelopment: true })).toBe("development");
    expect(
      resolveSpaceVibeDesktopFlavor({ isDevelopment: false, requestedFlavor: "development" }),
    ).toBe("production");
    expect(
      resolveSpaceVibeDesktopFlavor({
        isDevelopment: false,
        requestedFlavor: "development",
        allowDevelopmentOverride: true,
      }),
    ).toBe("development");
    expect(
      resolveSpaceVibeDesktopFlavor({ isDevelopment: false, requestedFlavor: " canary " }),
    ).toBe("canary");
    expect(resolveSpaceVibeDesktopFlavor({ isDevelopment: true, requestedFlavor: "canary" })).toBe(
      "canary",
    );
    expect(resolveSpaceVibeDesktopFlavor({ isDevelopment: false, requestedFlavor: "cua" })).toBe(
      "cua",
    );
    expect(resolveSpaceVibeDesktopFlavor({ isDevelopment: true, requestedFlavor: "CUA" })).toBe(
      "cua",
    );
    expect(resolveSpaceVibeDesktopFlavor({ isDevelopment: false, requestedFlavor: "beta" })).toBe(
      "beta",
    );
    expect(resolveSpaceVibeDesktopFlavor({ isDevelopment: false, requestedFlavor: " beta " })).toBe(
      "beta",
    );
    expect(resolveSpaceVibeDesktopFlavor({ isDevelopment: true, requestedFlavor: "beta" })).toBe(
      "beta",
    );
  });

  it("isolates development and Canary homes from packaged Stable", () => {
    expect(spacevibeDesktopIdentity("development").defaultHomeDirectoryName).toBe(".spacevibe-dev");
    expect(spacevibeDesktopIdentity("canary").defaultHomeDirectoryName).toBe(".spacevibe-canary");
    expect(spacevibeDesktopIdentity("cua").defaultHomeDirectoryName).toBe(".spacevibe-cua");
    expect(spacevibeDesktopIdentity("beta").defaultHomeDirectoryName).toBe(".spacevibe-beta");
    expect(spacevibeDesktopIdentity("production").defaultHomeDirectoryName).toBe(".spacevibe");
  });

  it.each(["production", "canary", "cua", "beta", "remote"] as const)(
    "uses the immutable %s package flavor despite inherited source settings",
    (packagedFlavor) => {
      expect(
        resolveSpaceVibeDesktopRuntimeFlavor({
          isPackaged: true,
          isDevelopment: true,
          packagedFlavor,
          requestedFlavor: "development",
          allowDevelopmentOverride: true,
        }),
      ).toBe(packagedFlavor);
    },
  );

  it("keeps legacy packaged Stable independent from a source shell's flavor", () => {
    expect(
      resolveSpaceVibeDesktopRuntimeFlavor({
        isPackaged: true,
        isDevelopment: false,
        requestedFlavor: "cua",
      }),
    ).toBe("production");
  });

  it("preserves source launcher routing, including its bundled macOS bootstrap", () => {
    expect(
      resolveSpaceVibeDesktopRuntimeFlavor({
        isPackaged: true,
        isDevelopment: false,
        requestedFlavor: "development",
        allowDevelopmentOverride: true,
      }),
    ).toBe("development");
    expect(
      resolveSpaceVibeDesktopRuntimeFlavor({
        isPackaged: false,
        isDevelopment: true,
        requestedFlavor: "canary",
      }),
    ).toBe("canary");
  });

  it.each(["development", "CUA", null])(
    "rejects malformed packaged identity %j before opening any profile",
    (packagedFlavor) => {
      expect(() =>
        resolveSpaceVibeDesktopRuntimeFlavor({
          isPackaged: true,
          isDevelopment: false,
          packagedFlavor,
        }),
      ).toThrow("packaged SpaceVibe desktop flavor is invalid");
    },
  );

  it("isolates smoke profiles only for source launches or isolated packages", () => {
    expect(canOverrideDesktopSmokeUserData({ packagedFlavor: "cua" })).toBe(true);
    expect(canOverrideDesktopSmokeUserData({ packagedFlavor: "beta" })).toBe(true);
    expect(canOverrideDesktopSmokeUserData({ packagedFlavor: "remote" })).toBe(true);
    expect(
      canOverrideDesktopSmokeUserData({
        sourceBuildMarker: SPACEVIBE_SOURCE_DESKTOP_BUILD_MARKER,
      }),
    ).toBe(true);
    for (const packagedFlavor of ["production", "canary", "development", null]) {
      expect(
        canOverrideDesktopSmokeUserData({
          packagedFlavor,
          sourceBuildMarker: SPACEVIBE_SOURCE_DESKTOP_BUILD_MARKER,
        }),
      ).toBe(false);
    }
    expect(canOverrideDesktopSmokeUserData({})).toBe(false);
  });
});
