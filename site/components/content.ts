/**
 * Every fact and link on the page. The claims restate ../../PRODUCT.md, ../../README.md and docs/internals;
 * tests/landing-facts.test.mjs checks the ones that would mislead a visitor if they went stale.
 */
export const GITHUB_URL = "https://github.com/spacevibe-lab/winch";
export const BUILD_URL = `${GITHUB_URL}#build-from-source`;
export const RELEASES_URL = `${GITHUB_URL}/releases`;
export const LICENSE_URL = `${GITHUB_URL}/blob/main/LICENSE`;

export const SITE = {
  url: "https://winch.spacevibe.dev",
  title: "Winch: your coding agents’ setup in one Mac app",
  description:
    "See the skills, subagents, hooks, MCP servers and permission rules of Claude Code and Codex in one Mac app: what runs, what never ran and what is allowed. Every change has Undo.",
} as const;

export const NAV = [
  { href: "#control", label: "Control" },
  { href: "#balance", label: "Balance" },
  { href: "#watch", label: "Watch" },
  { href: "#clean-up", label: "Clean up" },
] as const;

/** Where the core reads each agent's setup (docs/internals/inventory.md, mcp.md and rules.md). */
export const SOURCES = [
  {
    agent: "Claude Code",
    mark: "/brand/claude-spark-clay.svg",
    places: [
      ["~/.claude/settings.json", "Hooks and permission rules"],
      ["~/.claude/skills/", "Skills"],
      ["~/.claude/agents/", "Subagents"],
      ["~/.claude.json", "MCP servers"],
    ],
  },
  {
    agent: "Codex",
    mark: "/brand/codex-blossom-white.svg",
    places: [
      ["~/.codex/config.toml", "MCP servers and hooks"],
      ["~/.codex/hooks.json", "More hooks"],
      ["~/.codex/skills/", "Skills"],
      ["~/.agents/skills/", "More skills"],
      ["~/.codex/agents/", "Subagents"],
    ],
  },
] as const;

/** The rating plate: what Winch reads, writes and never does (PRODUCT.md, Boundaries; AGENTS.md S-R3 to S-R5). */
export const PLATE = [
  ["Reads", "Claude Code and Codex"],
  ["Writes", "Skills, subagents, hooks, MCP servers and permission rules. Never CLAUDE.md, AGENTS.md or model settings"],
  ["Undo", "Every change to your agents’ setup"],
  ["Runs", "No hook, script or MCP server command"],
  ["Network", "No requests"],
  ["Account", "None"],
  ["Telemetry", "None"],
  ["System", "macOS 13 or later, Apple silicon"],
  ["Licence", "GPL-3.0, free"],
] as const;

export const QUESTIONS = [
  {
    q: "Can I download it?",
    a: "Not yet. Winch is in pre-release, so today you build it from source. The first download will be posted under Releases on GitHub.",
  },
  {
    q: "How does it know that something never ran?",
    a: "It reads the session logs your agents already keep on your Mac. “Never ran” means the item appears in no log Winch has read. Codex does not record hook runs, so those are marked unmeasurable, not zero.",
  },
  {
    q: "Will it show my API keys?",
    a: "The env and header values of an MCP server are never shown. In commands and rules, Winch masks the credentials it recognises. A credential in an unusual form can still appear.",
  },
  {
    q: "Is the cost what I actually paid?",
    a: "No. It is an estimate at API rates, worked out from the tokens in your logs. If you are on a subscription, your bill is different.",
  },
  {
    q: "What about Cursor, Gemini CLI and other agents?",
    a: "Winch reads Claude Code and Codex today. Eight more agents are planned.",
  },
] as const;

/** The pictures scripts/site-shots.sh takes: [width, height] in CSS pixels, half of what the file holds. */
export const SHOTS = {
  inbox: [1280, 860],
  "inbox-phone": [440, 620],
  hooks: [1024, 808],
  "hooks-phone": [360, 470],
  rules: [360, 640],
  skills: [1024, 640],
  "skills-phone": [360, 330],
  usage: [704, 590],
  "usage-phone": [440, 560],
  limits: [844, 808],
  "limits-phone": [440, 460],
  never: [844, 640],
  "never-phone": [360, 330],
} as const;
export type ShotName = keyof typeof SHOTS;
