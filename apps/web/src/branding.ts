// Renderer branding follows the packaged protocol defined by desktopIdentity.
import { SPACEVIBE_REMOTE_DESKTOP_SCHEME } from "@spacevibe/shared/desktopIdentity";

export const APP_BASE_NAME = "SpaceVibe";
const isCanaryDesktop =
  typeof window !== "undefined" && window.location?.protocol === "spacevibe-canary:";
const isBetaDesktop =
  typeof window !== "undefined" && window.location?.protocol === "spacevibe-beta:";
const isRemoteDesktop =
  typeof window !== "undefined" &&
  window.location?.protocol === `${SPACEVIBE_REMOTE_DESKTOP_SCHEME}:`;
/** SpaceVibe Remote shares usage and diagnostics by default. */
export const IS_REMOTE_DESKTOP = isRemoteDesktop;
/** SpaceVibe Beta also runs always-on crash and release diagnostics. */
export const IS_BETA_DESKTOP = isBetaDesktop;
export const APP_DISPLAY_NAME = isRemoteDesktop
  ? "SpaceVibe Remote"
  : isCanaryDesktop
    ? "SpaceVibe Canary"
    : isBetaDesktop
      ? "SpaceVibe Beta"
      : import.meta.env.DEV
        ? `${APP_BASE_NAME} (Dev)`
        : APP_BASE_NAME;
export const APP_VERSION = import.meta.env.APP_VERSION || "0.0.0";
