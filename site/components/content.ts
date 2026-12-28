/**
 * Every fact and link on the page. The claims restate ../../PRODUCT.md, ../../README.md and docs/internals;
 * tests/landing-facts.test.mjs checks the ones that would mislead a visitor if they went stale.
 */
export const GITHUB_URL = "https://github.com/spacevibe-lab/winch";
export const BUILD_URL = `${GITHUB_URL}#build-from-source`;
export const RELEASES_URL = `${GITHUB_URL}/releases`;
export const ISSUES_URL = `${GITHUB_URL}/issues`;
export const LICENSE_URL = `${GITHUB_URL}/blob/main/LICENSE`;

export const SITE = {
  url: "https://winch.spacevibe.dev",
  title: "Winch: your coding agents’ setup in one Mac app",
  description:
    "See the skills, subagents, hooks, MCP servers and permission rules of Claude Code and Codex in one Mac app: what runs, what never ran and what is allowed. Every change to them has Undo.",
} as const;

export const NAV = [
  { href: "#inside", label: "What’s inside" },
  { href: "#pages", label: "Pages" },
  { href: "#privacy", label: "Privacy" },
  { href: "#open-source", label: "Open source" },
  { href: "#questions", label: "Questions" },
] as const;

export const AGENTS = [
  { name: "Claude Code", mark: "/brand/claude-spark-clay.svg" },
  { name: "Codex", mark: "/brand/codex-blossom-white.svg" },
] as const;

/** The app's pages, in the order and with the names of its sidebar (app/src/renderer/src/pages.ts). */
export const PAGES = [
  { key: "inbox", name: "Inbox", about: "What changed or needs a decision, from every other page." },
  { key: "hooks", name: "Hooks", about: "Which script fires on which event, how often it ran and how often it failed." },
  { key: "rules", name: "Rules", about: "Every allow, ask and deny in Claude Code’s settings files." },
  { key: "mcp", name: "MCP servers", about: "The command or address of each server and which agent has it." },
  { key: "skills", name: "Skills", about: "Who has each skill, how many sessions used it and when." },
  { key: "subagents", name: "Subagents", about: "The same view for the helpers your agents hand work to." },
  { key: "limits", name: "Limits", about: "What is left of each 5-hour and weekly window, and when it resets." },
  { key: "usage", name: "Usage", about: "Tokens and estimated cost by day, project and model." },
  { key: "activity", name: "Activity", about: "The sessions open now, the ones waiting for you and what failed." },
  { key: "storage", name: "Storage", about: "Old session logs and caches, and how much space they take." },
  { key: "agents", name: "Agents", about: "The agents found on this Mac. Turn one off to hide it in Winch." },
  { key: "settings", name: "Settings", about: "Open at login, the limits reading, and every change with its Undo." },
  { key: "how", name: "How Agents Work", about: "One task followed through an agent in five steps, and the page of Winch that acts on each step." },
] as const;
export type PageKey = (typeof PAGES)[number]["key"];

/** The tabs over the app window in the first screen. */
export const TOUR: readonly { key: PageKey; alt: string }[] = [
  { key: "inbox", alt: "The Inbox: 14 findings, among them two hooks whose script is missing and three rules that allow a whole tool with no prompt." },
  { key: "skills", alt: "The Skills page. Five skills are missing in Codex. diagnosing-bugs is selected, with an Add button beside Codex." },
  { key: "hooks", alt: "The Hooks page. block-env-edit.sh is selected: 24 runs in the last 7 days, 3 of them errors." },
  { key: "mcp", alt: "The MCP servers page. The server linear is selected; the value of its Authorization header is hidden." },
  { key: "rules", alt: "The Rules page. Read files is allowed for the whole tool, and a choice to change it to Ask is open." },
  { key: "limits", alt: "The Limits page. Five usage windows of two agents; the weekly Opus window has 12 percent left." },
  { key: "usage", alt: "The Usage page. A bar chart of the estimated cost per day over 30 days, 391 dollars in total, above a list of projects." },
  { key: "activity", alt: "The Activity page. One session waits for an answer and two are running; a running one is selected." },
  { key: "storage", alt: "The Storage page. Session logs older than 90 days and one cache are ticked, 3.9 MB to move to the Trash." },
];

/** One row per page: a picture of the page and what it is for. */
export const ROWS: readonly { key: PageKey; job: string; title: string; text: string; alt: string }[] = [
  {
    key: "hooks",
    job: "Control",
    title: "See which hook fires, and which one fails",
    text: "Hooks are grouped by the event that fires them, with runs and errors from Claude Code’s logs. A hook whose script is gone is marked as missing.",
    alt: "The Hooks page: 12 hooks, 2 with errors, 2 with a missing script and 1 that never ran, grouped by event.",
  },
  {
    key: "rules",
    job: "Control",
    title: "Find what runs without asking",
    text: "Every allow, ask and deny in Claude Code’s settings, file by file. A rule that opens a whole tool stands out. Change “read any file” from Allow to Ask without opening the file.",
    alt: "The Rules page: 21 rules, 3 of which allow a whole tool. Read(*) is marked first in the Global file.",
  },
  {
    key: "mcp",
    job: "Control",
    title: "Know what each MCP server can reach",
    text: "See the command or address behind each server, which agent has it, when it was last used, and which of its tools Claude Code runs without asking.",
    alt: "The MCP servers page: 12 servers, 1 that runs with no prompt, 1 with a missing script, 2 turned off and 3 that never ran.",
  },
  {
    key: "skills",
    job: "Clean up",
    title: "Take out what never ran",
    text: "Extras are easy to install and easy to forget. Winch checks your session logs and lists the skills, subagents, hooks and MCP servers that appear in none of them.",
    alt: "The Skills page showing only the three skills that never ran, among them review-change and webapp-testing.",
  },
  {
    key: "limits",
    job: "Watch",
    title: "Check what is left before a long job",
    text: "Each 5-hour and weekly window has a bar for what is left and a mark for the time that is left. When the bar ends before the mark, you are using the window faster than time passes.",
    alt: "The Limits page. Claude Code has 62 percent of its 5-hour window left and 12 percent of its weekly Opus window.",
  },
  {
    key: "usage",
    job: "Watch",
    title: "See where the tokens went",
    text: "Tokens and estimated cost for the last 7, 30 or 90 days, by project, model or day. It is worked out on your Mac from the logs your agents already keep.",
    alt: "The Usage page. 391 dollars of estimated cost, 329.4 million tokens and 145 sessions in 30 days, as a bar chart.",
  },
  {
    key: "activity",
    job: "Watch",
    title: "Spot the command that keeps failing",
    text: "Activity lists the sessions open now and the ones waiting for your answer. Its second tab holds the commands and hooks that failed in the last 14 days, and whether they passed since.",
    alt: "The failures tab of the Activity page: 5 failures, 2 of them still failing, among them a curl command and git push.",
  },
  {
    key: "storage",
    job: "Clean up",
    title: "Move old logs out, keep the counts",
    text: "Pick an age and Winch moves older session logs and caches to the macOS Trash. Your usage history stays, and Undo moves the files back.",
    alt: "The Storage page: 6.3 MB can be moved. Claude Code’s session logs older than 90 days are ticked.",
  },
];

/** What a file already tells you, and what Winch reads out of it (docs/internals/inventory.md, mcp.md, rules.md, usage.md). */
export const COMPARE = [
  ["Settings files", "~/.claude/settings.json", "Hooks and permission rules, as JSON.", "Which hook ran, which one failed, and which rule allows a whole tool."],
  ["Skill folders", "~/.claude/skills, ~/.codex/skills", "One folder for each skill, kept per agent.", "Which agent lacks a skill, how many sessions used it, and which never ran."],
  ["MCP settings", "~/.claude.json, ~/.codex/config.toml", "The same servers, in two formats.", "One list for both agents, and Add writes a server in the other one’s format."],
  ["Session logs", "~/.claude/projects, ~/.codex/sessions", "Everything your agents did, a file for each session.", "Tokens, estimated cost, failed commands and usage limits, on one page each."],
] as const;

/** Where the core reads each agent's setup (docs/internals/inventory.md, mcp.md and rules.md). */
export const SOURCES = [
  {
    agent: "Claude Code",
    places: [
      ["~/.claude/settings.json", "Hooks and permission rules"],
      ["~/.claude/skills/", "Skills"],
      ["~/.claude/agents/", "Subagents"],
      ["~/.claude.json", "MCP servers"],
    ],
  },
  {
    agent: "Codex",
    places: [
      ["~/.codex/config.toml", "MCP servers and hooks"],
      ["~/.codex/hooks.json", "More hooks"],
      ["~/.codex/skills/", "Skills"],
      ["~/.agents/skills/", "More skills"],
      ["~/.codex/agents/", "Subagents"],
    ],
  },
] as const;

export const QUESTIONS = [
  {
    group: "Getting it",
    items: [
      ["Can I download it?", "Not yet. Winch is in pre-release, so today you build it from source. The first download will be posted under Releases on GitHub."],
      ["What do I need to build it?", "A Mac with Apple silicon and macOS 13 or later, Go 1.26, Node.js with npm, and Apple’s Command Line Tools. Xcode itself is not needed."],
      ["Which agents does it work with?", "Claude Code and Codex today. Eight more agents are planned."],
    ],
  },
  {
    group: "Your setup",
    items: [
      ["Can it break my setup?", "Every change to your agents’ setup keeps a copy of what was there, and Undo puts it back. Winch never writes CLAUDE.md, AGENTS.md or model settings."],
      ["Can it add everything to both agents?", "Skills, subagents and MCP servers go both ways, except an SSE server, which Codex cannot use. Hooks can be added to Claude Code, not to Codex. Rules are Claude Code’s own."],
      ["Will it show my API keys?", "The env and header values of an MCP server are never shown. In commands and rules, Winch masks the credentials it recognises. A credential in an unusual form can still appear."],
    ],
  },
  {
    group: "The numbers",
    items: [
      ["How does it know that something never ran?", "It reads the session logs your agents already keep on your Mac. “Never ran” means the item appears in no log Winch has read. Codex does not record hook runs, so those are marked unmeasurable, not zero."],
      ["Is the cost what I actually paid?", "No. It is an estimate at API rates, worked out from the tokens in your logs. If you are on a subscription, your bill is different."],
    ],
  },
] as const;

/** The pictures scripts/site-shots.sh takes: [width, height] in CSS pixels, half of what the file holds. */
export const SIZES = { window: [1280, 800], row: [704, 480], phone: [440, 400], add: [360, 330] } as const;
