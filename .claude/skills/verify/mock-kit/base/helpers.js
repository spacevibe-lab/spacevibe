/* oxlint-disable no-unused-vars -- a fragment: build-mock.mjs joins it with the mock's own declaration, which uses these names. */
/* Shared mock helpers: real icons, provider logos and sample data. build-mock.mjs fills the __PLACEHOLDERS__. */
/* Icons and provider logos are rendered from the app's own code (lib/icons.tsx, components/providerIconGlyphs.tsx)
   by extract-icons.mjs; the SpaceVibe mark comes from apps/web/public/spacevibe-logo.svg. */
const UI = __ICONS_UI__;
const GLYPH = __ICONS_PROV__;
const MARK = `<svg class="mark" viewBox="0 0 512 512" aria-label="SpaceVibe">__LOGO_PATHS__</svg>`;
const I = (name, cls = "") =>
  `<span class="ico ${cls}" aria-hidden="true">${UI[name] || ""}</span>`;
const ic = {
  check: I("CheckIcon"),
  alert: I("TriangleAlertIcon"),
  folder: I("FolderIcon"),
  redo: I("RefreshCwIcon"),
  ext: I("ArrowUpRightIcon"),
  branch: I("GitBranchIcon"),
  spin: `<span class="ico spin" aria-hidden="true">${UI.LoaderCircleIcon || ""}</span>`,
};
/* The 10 visible providers in app order (packages/shared/src/providerMetadata.ts). */
const PROV = [
  ["Codex", "OpenAIIcon"],
  ["Claude", "ClaudeIcon"],
  ["Cursor", "CursorIcon"],
  ["Antigravity", "AntigravityIcon"],
  ["Grok", "GrokIcon"],
  ["Droid", "DroidIcon"],
  ["OpenCode", "OpenCodeIcon"],
  ["Pi", "PiIcon"],
  ["Devin", "DevinIcon"],
  ["Oh My Pi", "OmpIcon"],
];
const src = (keys) =>
  `<span class="srcs">${keys.map((k) => `<span class="ico">${GLYPH[k] || ""}</span>`).join("")}</span>`;
const logo = (p, cls = "logo20") =>
  `<span class="glyph" aria-hidden="true"><span class="ico ${cls}">${GLYPH[p[1]] || ""}</span></span>`;
/* name, path, sources, last active, days ago, chats. Active in the last 30 days = preselected (contracts projectImport `recommended`). */
/* Same sample as the Before capture (demo Claude Code home under --provider-home): chats = conversations still to import. */
const PROJ = [
  ["spacevibe", "~/Development/spacevibe", ["ClaudeIcon"], "2h", 0, 6],
  ["tinysift", "~/Development/tinysift", ["ClaudeIcon"], "1d", 1, 4],
  ["kyant.dev", "~/Development/kyant.dev", ["ClaudeIcon"], "3d", 3, 3],
  ["video-kit", "~/Development/video-kit", ["ClaudeIcon"], "5d", 5, 2],
  ["docs-site", "~/Development/docs-site", ["ClaudeIcon"], "6w", 42, 2],
  ["model-lab", "~/Development/model-lab", ["ClaudeIcon"], "3mo", 90, 1],
];
