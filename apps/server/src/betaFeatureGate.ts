// FILE: betaFeatureGate.ts
// Purpose: The server's read of the shared Beta-only feature list.
// Layer: Runtime gate (consumed by settings projection and provider messaging)
// Exports: SERVER_DESKTOP_FLAVOR, isServerBetaFeatureEnabled

import { desktopFlavorFromBundleId, isBetaFeatureEnabled } from "@spacevibe/shared/betaFeatures";
import { SPACEVIBE_DESKTOP_BUNDLE_ID_ENV } from "@spacevibe/shared/desktopIdentity";

/** The hosting desktop's flavor; "unknown" (non-desktop hosts) keeps Beta-only features on. */
export const SERVER_DESKTOP_FLAVOR = desktopFlavorFromBundleId(
  process.env[SPACEVIBE_DESKTOP_BUNDLE_ID_ENV],
);

export const isServerBetaFeatureEnabled = (feature: string): boolean =>
  isBetaFeatureEnabled(feature, SERVER_DESKTOP_FLAVOR);
