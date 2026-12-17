import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Copy rules from DESIGN.md (Copy): no em dash, "…" instead of three dots, sentence case.
// Legacy strings are ratcheted per file: counts may shrink and must be lowered here, never grow.

const ALLOWED_LEGACY_EM_DASHES: Readonly<Record<string, number>> = {
  "chat.json": 3,
};
const ALLOWED_LEGACY_THREE_DOTS: Readonly<Record<string, number>> = {
  "automation.json": 1,
  "chat.json": 17,
  "common.json": 20,
  "computer.json": 5,
  "desktop.json": 2,
  "git.json": 12,
  "settings.json": 8,
  "workspace.json": 12,
};
const ALLOWED_LEGACY_TITLE_CASE: Readonly<Record<string, number>> = {
  "chat.json": 26,
  "common.json": 2,
  "git.json": 3,
  "onboarding.json": 2,
  "settings.json": 8,
  "workspace.json": 23,
};

// desktop.json feeds the native macOS menu bar and system dialogs, which keep Title Case so they
// match the system's own items around them.
const TITLE_CASE_EXEMPT_FILES = new Set(["desktop.json"]);

// Names keep their own capitals; they are removed before a label is judged.
const PROPER_NOUNS = [
  "SpaceVibe Beta",
  "SpaceVibe",
  "Claude Code",
  "GitHub",
  "GitLab",
  "iOS Simulator",
  "AppSnap",
  "Computer Use",
  "Full Disk Access",
  "System Settings",
  "File Explorer",
  "Finder",
  "Hubs",
];

const SMALL_WORDS = new Set(
  "a an the and or of to in on for with by at from as vs via into per but nor".split(" "),
);

const localeDir = join(import.meta.dirname, "en");

function flatten(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") out.push(value);
  else if (value && typeof value === "object")
    for (const child of Object.values(value)) flatten(child, out);
  return out;
}

const stringsByFile = new Map(
  readdirSync(localeDir)
    .filter((name) => name.endsWith(".json"))
    .map((name) => [
      name,
      flatten(JSON.parse(readFileSync(join(localeDir, name), "utf8")) as unknown),
    ]),
);

// A short label (2 to 6 words, no sentence punctuation) whose every word after the first starts
// with a capital, once names and placeholders are removed.
function isTitleCaseLabel(text: string): boolean {
  if (/[.!?:]$/.test(text.trim())) return false;
  let stripped = text.replace(/\{\{[^}]+\}\}/g, " ");
  for (const noun of PROPER_NOUNS) stripped = stripped.replaceAll(noun, " ");
  const words = stripped.split(/\s+/).filter((word) => /^[A-Za-z]/.test(word));
  if (words.length < 2 || words.length > 6) return false;
  const rest = words.slice(1);
  return (
    rest.every((word) => SMALL_WORDS.has(word) || /^[A-Z]/.test(word)) &&
    rest.some((word) => /^[A-Z][a-z]/.test(word))
  );
}

function ratchetErrors(
  test: (text: string) => boolean,
  allowed: Readonly<Record<string, number>>,
  tableName: string,
  exempt: ReadonlySet<string> = new Set(),
): string[] {
  const errors: string[] = [];
  for (const [file, strings] of stringsByFile) {
    if (exempt.has(file)) continue;
    const hits = strings.filter(test);
    const limit = allowed[file] ?? 0;
    if (hits.length > limit)
      errors.push(`${file}: found ${hits.length} (allowed ${limit}): ${hits.join(" | ")}`);
    if (hits.length < limit)
      errors.push(
        `${file}: decreased from ${limit} to ${hits.length}; lower ${tableName} in locales/enCopy.test.ts`,
      );
  }
  return errors;
}

describe("English copy", () => {
  it("uses no em dash", () => {
    const errors = ratchetErrors(
      (text) => text.includes("—"),
      ALLOWED_LEGACY_EM_DASHES,
      "ALLOWED_LEGACY_EM_DASHES",
    );
    expect(
      errors,
      `Use a period, comma, colon or parentheses (DESIGN.md, Copy):\n${errors.join("\n")}`,
    ).toEqual([]);
  });

  it("writes an ellipsis as one character", () => {
    const errors = ratchetErrors(
      (text) => text.includes("..."),
      ALLOWED_LEGACY_THREE_DOTS,
      "ALLOWED_LEGACY_THREE_DOTS",
    );
    expect(errors, `Use "…", not "..." (DESIGN.md, Copy):\n${errors.join("\n")}`).toEqual([]);
  });

  it("writes labels in sentence case", () => {
    const errors = ratchetErrors(
      isTitleCaseLabel,
      ALLOWED_LEGACY_TITLE_CASE,
      "ALLOWED_LEGACY_TITLE_CASE",
      TITLE_CASE_EXEMPT_FILES,
    );
    expect(
      errors,
      `Capitalize only the first word and names (DESIGN.md, Copy):\n${errors.join("\n")}`,
    ).toEqual([]);
  });
});
