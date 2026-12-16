// FILE: betaChannel.ts
// Purpose: Shared constants and types for the Stable ↔ SpaceVibe Beta handoff flow.
// Layer: Shared contracts (consumed by desktop main, server, and web settings UI)

import { Schema } from "effect";

/** Beta's data home; stable writes the import marker here, the beta server consumes it. */
export const SPACEVIBE_BETA_HOME_DIR_NAME = ".spacevibe-beta";
export const BETA_IMPORT_REQUEST_FILE_NAME = "import-requested.json";
export const BETA_IMPORT_RESULT_FILE_NAME = "import-result.json";

/**
 * electron-builder NSIS `guid` for beta builds. The uninstall registry key is
 * the raw GUID (no braces; see app-builder-lib NsisTarget / multiUser.nsh).
 * Never reuse a GUID another app ships: the installer runs whatever uninstaller
 * that key names. All three flavor GUIDs were replaced on 2026-12-16 because the
 * inherited ones were still in use by the app this one was forked from.
 */
export const SPACEVIBE_BETA_WINDOWS_INSTALLER_GUID = "1ce5d3c3-31fe-4684-a8dc-1d3b086c73dd";

/** Public release listing; the newest `v*-beta.N` prerelease is the current beta build. */
export const SPACEVIBE_BETA_RELEASES_URL =
  "https://github.com/spacevibe-lab/spacevibe/releases?q=prerelease%3Atrue";

/** Latest stable release, offered from beta when stable SpaceVibe is not installed. */
export const SPACEVIBE_STABLE_RELEASES_URL =
  "https://github.com/spacevibe-lab/spacevibe/releases/latest";

/** electron-builder NSIS `guid` for stable (production) builds. */
export const SPACEVIBE_STABLE_WINDOWS_INSTALLER_GUID = "3604b1d3-98be-43be-86ea-845f4074536c";

/** GitHub API releases endpoint probed for the newest `v*-beta.N` tag. */
export const SPACEVIBE_BETA_RELEASES_API_URL =
  "https://api.github.com/repos/spacevibe-lab/spacevibe/releases?per_page=30";

/**
 * Environment overrides for the beta install flow. `SPACEVIBE_BETA_HOME` moves the
 * beta data home everywhere it is resolved (stable's import marker, beta's own
 * base dir, the running-probe). `SPACEVIBE_BETA_FEED_URL` points at a base URL
 * serving `beta-mac.yml` plus the files it lists; `SPACEVIBE_BETA_INSTALL_DIR` and
 * `SPACEVIBE_BETA_USER_DATA` relocate the app bundle and its Electron profile.
 */
export const SPACEVIBE_BETA_HOME_ENV = "SPACEVIBE_BETA_HOME";
export const SPACEVIBE_BETA_FEED_URL_ENV = "SPACEVIBE_BETA_FEED_URL";
export const SPACEVIBE_BETA_INSTALL_DIR_ENV = "SPACEVIBE_BETA_INSTALL_DIR";
export const SPACEVIBE_BETA_USER_DATA_ENV = "SPACEVIBE_BETA_USER_DATA";

/**
 * Set by stable when it launches beta, so "Switch back to SpaceVibe" reopens that
 * exact stable app with its own data home instead of guessing install paths.
 */
export const SPACEVIBE_STABLE_EXECUTABLE_ENV = "SPACEVIBE_STABLE_EXECUTABLE";
export const SPACEVIBE_STABLE_HOME_ENV = "SPACEVIBE_STABLE_HOME";

/** Tag shape of a beta release: `v<version>-beta.<N>`. */
export const BETA_RELEASE_TAG_PATTERN = /^v\d+\.\d+\.\d+-beta\.\d+$/;

export const BetaImportRequest = Schema.Struct({
  version: Schema.Literal(1),
  requestedAt: Schema.String,
  /** Absolute path of the requesting install's SpaceVibe home (e.g. `~/.spacevibe`). */
  sourceHomeDir: Schema.String,
});
export type BetaImportRequest = typeof BetaImportRequest.Type;

export const BetaImportResult = Schema.Struct({
  version: Schema.Literal(1),
  completedAt: Schema.String,
  ok: Schema.Boolean,
  error: Schema.optional(Schema.String),
});
export type BetaImportResult = typeof BetaImportResult.Type;

export const decodeBetaImportRequest = Schema.decodeUnknownSync(BetaImportRequest);
export const decodeBetaImportResult = Schema.decodeUnknownSync(BetaImportResult);
