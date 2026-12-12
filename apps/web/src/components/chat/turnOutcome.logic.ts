// FILE: turnOutcome.logic.ts
// Purpose: Pure helpers for the outcome-first transcript (dev switch): which commands are
//          checks, how a settled turn's outcome card reads, how many steps a turn took,
//          and the rows the outcome-first transcript lists.
// Layer: Web chat presentation helpers
// Exports: isCheckCommand, deriveTurnChecks, deriveTurnOutcome, countTurnSteps,
//          deriveOutcomeFirstRows

import type { WorkLogEntry } from "../../session-logic";
import type { TurnDiffFileChange } from "../../types";
import type { ChatWorkDensity } from "../../appSettings";
import {
  inlineWorkGroupListEntries,
  standaloneWorkGroupListEntries,
  type MessagesTimelineRow,
} from "./MessagesTimeline.logic";
import { isSummarizableToolCallEntry } from "./toolCallGroup.logic";

// ── Check classifier ─────────────────────────────────────────────────────────
// A command is a check when it is recognised by name: a test, lint, typecheck,
// check or build run, including repo scripts with those names (`bun run lint`,
// `npm test`, `bun run migrations:check`). Installs, dev servers, git and
// file commands are not checks.

const CHECK_WORDS = new Set([
  "test",
  "tests",
  "lint",
  "typecheck",
  "type-check",
  "types",
  "tsc",
  "check",
  "checks",
  "build",
  "verify",
  "e2e",
  "clippy",
  "vet",
]);

// Script runners whose next word (after an optional `run`) names a repo script.
const SCRIPT_RUNNERS = new Set([
  "bun",
  "npm",
  "pnpm",
  "yarn",
  "deno",
  "turbo",
  "nx",
  "make",
  "just",
]);

// Tools that are checks on their own, whatever arguments follow.
const CHECK_TOOLS = new Set([
  "tsc",
  "vue-tsc",
  "pytest",
  "vitest",
  "jest",
  "mocha",
  "playwright",
  "eslint",
  "oxlint",
  "biome",
  "ruff",
  "mypy",
  "pyright",
  "flake8",
  "pylint",
  "rubocop",
  "rspec",
  "phpunit",
  "golangci-lint",
  "shellcheck",
  "swiftlint",
  "ctest",
  "tox",
  "nox",
]);

// Toolchains whose subcommand decides: `cargo test`, `go vet`, `swift build`.
const TOOLCHAIN_CHECK_SUBCOMMANDS: Readonly<Record<string, ReadonlySet<string>>> = {
  cargo: new Set(["test", "check", "build", "clippy", "nextest", "fmt"]),
  go: new Set(["test", "build", "vet"]),
  swift: new Set(["test", "build"]),
  dotnet: new Set(["test", "build"]),
  gradle: new Set(["test", "check", "build", "lint"]),
  gradlew: new Set(["test", "check", "build", "lint"]),
  mvn: new Set(["test", "verify", "package", "compile"]),
  mix: new Set(["test", "compile", "credo"]),
  xcodebuild: new Set(["test", "build"]),
  rake: new Set(["test", "spec"]),
};

// Prefixes that only launch the real command: `npx tsc`, `uv run pytest`.
const LAUNCHER_PREFIXES: ReadonlyArray<ReadonlyArray<string>> = [
  ["npx"],
  ["bunx"],
  ["pnpx"],
  ["pnpm", "exec"],
  ["pnpm", "dlx"],
  ["yarn", "dlx"],
  ["uv", "run"],
  ["poetry", "run"],
  ["pipenv", "run"],
  ["bundle", "exec"],
  ["python", "-m"],
  ["python3", "-m"],
  ["time"],
  ["env"],
  ["sudo"],
  ["nice"],
];

function stripQuotes(word: string): string {
  return word.replace(/^['"]|['"]$/g, "");
}

function commandWords(segment: string): string[] {
  const words = segment.trim().split(/\s+/u).filter(Boolean).map(stripQuotes);
  // Leading environment assignments (`CI=1 bun test`).
  while (words.length > 0 && /^[A-Za-z_][A-Za-z0-9_]*=/u.test(words[0]!)) words.shift();
  // `timeout 60 bun test`
  if (words[0] === "timeout" && words.length > 2) words.splice(0, 2);
  for (let changed = true; changed; ) {
    changed = false;
    for (const prefix of LAUNCHER_PREFIXES) {
      if (prefix.every((word, index) => words[index] === word) && words.length > prefix.length) {
        words.splice(0, prefix.length);
        changed = true;
      }
    }
  }
  return words;
}

function toolName(word: string): string {
  // `./node_modules/.bin/tsc`, `./gradlew`
  return (word.split("/").pop() ?? word).toLowerCase();
}

// A script name such as `lint`, `test:unit`, `migrations:check`, `typecheck-web`.
function isCheckScriptName(name: string): boolean {
  return name
    .toLowerCase()
    .split(/[:._/-]/u)
    .some((part) => CHECK_WORDS.has(part) || part === "typecheck");
}

// Runner flags that take a value (`bun --cwd apps/web test`, `pnpm --filter web lint`).
const VALUE_FLAGS = new Set([
  "--cwd",
  "-C",
  "--filter",
  "-F",
  "--prefix",
  "--dir",
  "--workspace",
  "-w",
]);

// The words left once flags (and the values of flags that take one) are dropped.
function positionalWords(words: ReadonlyArray<string>): string[] {
  const positional: string[] = [];
  for (let index = 0; index < words.length; index += 1) {
    const word = words[index]!;
    if (word.startsWith("-")) {
      if (VALUE_FLAGS.has(word)) index += 1;
      continue;
    }
    positional.push(word);
  }
  return positional;
}

function isCheckSegment(segment: string): boolean {
  const words = commandWords(segment);
  const first = words[0];
  if (!first) return false;
  const tool = toolName(first);
  if (CHECK_TOOLS.has(tool)) return true;
  const subcommands = TOOLCHAIN_CHECK_SUBCOMMANDS[tool];
  if (subcommands) {
    const sub = words.slice(1).find((word) => !word.startsWith("-"));
    return sub !== undefined && subcommands.has(sub.toLowerCase());
  }
  if (SCRIPT_RUNNERS.has(tool)) {
    const rest = positionalWords(words.slice(1));
    const script = rest[0] === "run" || rest[0] === "run-script" ? rest[1] : rest[0];
    return script !== undefined && isCheckScriptName(script);
  }
  return false;
}

/** True when a shell command runs a check (test, lint, typecheck, check, build). */
export function isCheckCommand(command: string | null | undefined): boolean {
  if (!command) return false;
  // `cd apps/web && bun run lint`, `bun install; bun test`
  return command
    .split(/&&|\|\||;|\n/u)
    .map((segment) => segment.split("|")[0] ?? "")
    .some(isCheckSegment);
}

// ── Checks a turn ran ────────────────────────────────────────────────────────

export type TurnCheckStatus = "passed" | "failed" | "running";

export interface TurnCheck {
  readonly id: string;
  readonly command: string;
  readonly status: TurnCheckStatus;
  readonly exitCode: number | null;
}

function entryCommand(entry: WorkLogEntry): string | null {
  return entry.rawCommand ?? entry.command ?? entry.toolDetails?.command ?? null;
}

export function checkStatusOf(entry: WorkLogEntry): TurnCheckStatus {
  if (entry.exitCode !== undefined) return entry.exitCode === 0 ? "passed" : "failed";
  const exitCode = entry.toolDetails?.output?.exitCode;
  if (exitCode !== undefined) return exitCode === 0 ? "passed" : "failed";
  if (entry.toolStatus === "failed" || entry.tone === "error") return "failed";
  if (entry.toolStatus === "running") return "running";
  return "passed";
}

/** The checks among a turn's work entries, in the order they ran. */
export function deriveTurnChecks(entries: ReadonlyArray<WorkLogEntry>): TurnCheck[] {
  const checks: TurnCheck[] = [];
  for (const entry of entries) {
    const command = entryCommand(entry);
    if (!command || !isCheckCommand(command)) continue;
    const exitCode = entry.exitCode ?? entry.toolDetails?.output?.exitCode ?? null;
    checks.push({ id: entry.id, command, status: checkStatusOf(entry), exitCode });
  }
  return checks;
}

// ── Outcome card ─────────────────────────────────────────────────────────────

/**
 * - `passed`: every check passed (green).
 * - `checks-failed`: a check failed (red "Checks failed").
 * - `not-checked`: files changed but no check ran (orange, "Not checked" chip).
 * - `provider-error`: the provider ended the turn (red), distinct from a failed command.
 * - `stopped`: the user pressed Stop (orange, no Retry).
 */
export type TurnOutcomeState =
  | "passed"
  | "checks-failed"
  | "not-checked"
  | "provider-error"
  | "stopped";

export interface TurnOutcome {
  readonly state: TurnOutcomeState;
  readonly files: ReadonlyArray<TurnDiffFileChange>;
  readonly checks: ReadonlyArray<TurnCheck>;
  readonly additions: number;
  readonly deletions: number;
}

export interface TurnOutcomeInput {
  readonly files: ReadonlyArray<TurnDiffFileChange>;
  readonly entries: ReadonlyArray<WorkLogEntry>;
  /** How the turn ended: from its settled header; absent means it completed. */
  readonly ending?: "completed" | "stopped" | "interrupted" | undefined;
}

/**
 * The card a settled turn leads with, or null for a turn that only answered
 * (no files changed, no checks, ended normally).
 */
export function deriveTurnOutcome(input: TurnOutcomeInput): TurnOutcome | null {
  const checks = deriveTurnChecks(input.entries).filter((check) => check.status !== "running");
  const files = input.files;
  const ending = input.ending ?? "completed";
  if (ending === "completed" && files.length === 0 && checks.length === 0) return null;
  // A stopped turn with nothing to show reads as its own quiet line, not a card.
  if (ending === "stopped" && files.length === 0 && checks.length === 0) return null;
  const additions = files.reduce((sum, file) => sum + (file.additions ?? 0), 0);
  const deletions = files.reduce((sum, file) => sum + (file.deletions ?? 0), 0);
  const state: TurnOutcomeState =
    ending === "interrupted"
      ? "provider-error"
      : ending === "stopped"
        ? "stopped"
        : checks.some((check) => check.status === "failed")
          ? "checks-failed"
          : checks.length > 0
            ? "passed"
            : "not-checked";
  return { state, files, checks, additions, deletions };
}

/** Steps a turn took: its tool calls, or every folded item when it made none. */
export function countTurnSteps(entries: ReadonlyArray<WorkLogEntry>, itemCount: number): number {
  const toolCalls = entries.filter(isSummarizableToolCallEntry).length;
  return toolCalls > 0 ? toolCalls : itemCount;
}

// ── Rows ─────────────────────────────────────────────────────────────────────

// Entries that carry their own card or affordance stay visible in the transcript;
// only plain steps fold into the running turn's "Steps so far".
function isFoldableLiveStep(entry: WorkLogEntry): boolean {
  return (
    !entry.turnFailure &&
    !entry.providerHandoff &&
    !entry.spacevibeThreadCreation &&
    !entry.canvasTurn &&
    !entry.subagentRun &&
    !entry.computerControlDenied &&
    !entry.computerSetupRequired &&
    !entry.taskList &&
    !entry.automation &&
    !entry.connectorProposalId
  );
}

export interface OutcomeFirstRows {
  readonly rows: MessagesTimelineRow[];
  /** The running turn's steps so far, oldest first; empty when no turn runs. */
  readonly liveSteps: WorkLogEntry[];
}

/**
 * Rows for the outcome-first transcript. The live "Working for" header gives way to the
 * running card, and in Compact the running turn's plain step rows fold into the card's
 * "Steps so far" instead of listing one by one. Settled turns are already folded into
 * their terminal answer by row derivation.
 */
export function deriveOutcomeFirstRows(
  rows: ReadonlyArray<MessagesTimelineRow>,
  density: ChatWorkDensity,
): OutcomeFirstRows {
  const hasWorkingRow = rows.at(-1)?.kind === "working";
  let liveStart = rows.length;
  if (hasWorkingRow) {
    liveStart = 0;
    for (let index = rows.length - 1; index >= 0; index -= 1) {
      const row = rows[index]!;
      if (row.kind === "message" && row.message.role === "user") {
        liveStart = index + 1;
        break;
      }
    }
  }
  const liveSteps: WorkLogEntry[] = [];
  const next: MessagesTimelineRow[] = [];
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index]!;
    if (row.kind === "working-header") continue;
    // A settled turn the provider (or the user) ended before any answer is a run of
    // work rows whose last row carries the end marker. It folds into that last row,
    // which renders the outcome card and keeps the steps behind its fold.
    if (index < liveStart && row.kind === "work") {
      let end = index;
      while (end + 1 < liveStart && rows[end + 1]!.kind === "work") end += 1;
      const last = rows[end]!;
      if (last.kind === "work" && last.turnEndMarker !== undefined) {
        const groupedEntries = rows
          .slice(index, end + 1)
          .flatMap((candidate) => (candidate.kind === "work" ? candidate.groupedEntries : []));
        next.push(end === index ? last : { ...last, groupedEntries });
        index = end;
        continue;
      }
    }
    if (index >= liveStart && row.kind === "work") {
      const entries = standaloneWorkGroupListEntries(row.groupedEntries);
      liveSteps.push(...entries.filter(isFoldableLiveStep));
      const foldsAway =
        density === "compact" &&
        row.turnEndMarker === undefined &&
        row.groupedEntries.every(isFoldableLiveStep);
      if (foldsAway) continue;
    } else if (index >= liveStart && row.kind === "message" && row.message.role === "assistant") {
      liveSteps.push(
        ...inlineWorkGroupListEntries(row.leadingWorkEntries ?? []).filter(isFoldableLiveStep),
        ...inlineWorkGroupListEntries(row.inlineWorkEntries ?? []).filter(isFoldableLiveStep),
      );
    }
    next.push(row);
  }
  return { rows: next, liveSteps };
}

/** Files a turn's own edits name, for a turn that ended before its checkpoint diff. */
export function changedFilesOfEntries(entries: ReadonlyArray<WorkLogEntry>): TurnDiffFileChange[] {
  const paths = new Set<string>();
  for (const entry of entries) {
    for (const path of entry.changedFiles ?? []) paths.add(path);
  }
  return [...paths].map((path) => ({ path }));
}
