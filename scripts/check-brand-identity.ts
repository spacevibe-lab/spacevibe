// FILE: check-brand-identity.ts
// Purpose: Prevents retired upstream identities from returning to tracked files.

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const characters = (...codes: number[]): string => String.fromCharCode(...codes);
const retiredShortName = characters(116, 51);
const retiredFirstName = `${retiredShortName}${characters(99, 111, 100, 101)}`;
const retiredCompanyName = `${retiredShortName}${characters(116, 111, 111, 108, 115)}`;
const retiredSecondName = characters(100, 112, 99, 111, 100, 101);
const retiredPredecessorName = characters(99, 111, 100, 101, 116, 104, 105, 110, 103);
const retiredThirdName = characters(115, 121, 110, 97, 114, 97);
const retiredThirdDomain = `try${retiredThirdName}`;
const retiredThirdOwnerSlug = characters(
  101,
  109,
  97,
  110,
  117,
  101,
  108,
  101,
  100,
  105,
  112,
  105,
  101,
  116,
  114,
  111,
);
const retiredCompanyDisplayName = `${characters(84, 51)} ${characters(84, 111, 111, 108, 115)}`;

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const joinedWithOptionalSeparator = (left: string, right: string): string =>
  `${escapeRegExp(left)}[\\s._/@:-]*${escapeRegExp(right)}`;

const forbiddenPatterns = [
  new RegExp(
    joinedWithOptionalSeparator(retiredShortName, retiredFirstName.slice(retiredShortName.length)),
    "i",
  ),
  new RegExp(
    joinedWithOptionalSeparator(
      retiredShortName,
      retiredCompanyName.slice(retiredShortName.length),
    ),
    "i",
  ),
  new RegExp(
    joinedWithOptionalSeparator(retiredSecondName.slice(0, 2), retiredSecondName.slice(2)),
    "i",
  ),
  new RegExp(escapeRegExp(retiredPredecessorName), "i"),
  new RegExp(escapeRegExp(retiredThirdDomain), "i"),
  new RegExp(escapeRegExp(retiredThirdName), "i"),
  new RegExp(escapeRegExp(retiredThirdOwnerSlug), "i"),
  new RegExp(`@${escapeRegExp(retiredCompanyName)}`, "i"),
  new RegExp(
    `(?:^|[\\s"'\\x60./:@_-])${escapeRegExp(retiredShortName)}(?:$|[\\s"'\\x60./:@_-])`,
    "i",
  ),
] as const;

// Windows installer GUIDs (Stable, Beta, Remote) the retired upstream app still ships.
// NSIS runs the uninstaller registered under its GUID, so reusing one makes installing
// either app silently remove the other. Stored as SHA-256 of the lowercase GUID so this
// file does not contain them.
const retiredInstallerGuidDigests: ReadonlySet<string> = new Set([
  "309b6c31fbfa8d9ea32c77a30f5387d093c7308a27d740ed5023ed3546c752fa",
  "36778681985655d87cf5e5495fdacc934568b7edbbe88a04705f01c2543711b2",
  "1de5af0550750d7e76f17038a4c473735b0357d454b266bdb353f986d822629c",
]);
const guidPattern = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

function containsRetiredInstallerGuid(value: string): boolean {
  for (const match of value.matchAll(guidPattern)) {
    const digest = createHash("sha256").update(match[0].toLowerCase()).digest("hex");
    if (retiredInstallerGuidDigests.has(digest)) return true;
  }
  return false;
}

interface ApprovedIdentityLine {
  readonly path: string;
  readonly line: string;
  readonly markdownSection?: string;
}

const approvedIdentityLines: readonly ApprovedIdentityLine[] = [
  // Exact upstream/license provenance only; surrounding product copy still fails.
  {
    path: "docs/implementation/cloudflare-remote/UPSTREAM-COMPATIBILITY.md",
    markdownSection: "# Upstream managed-connection compatibility",
    line: `Read-only upstream: [upstream repository](https://github.com/pingdotgg/${retiredFirstName}/tree/d15210cd3da79f9a1a495a6309d912d76362a046), commit \`d15210cd3da79f9a1a495a6309d912d76362a046\`, 2026-09-28. Required references read: \`docs/internals/${retiredShortName}-connect.md\`, \`docs/operations/connect-setup.md\`, \`docs/user/remote-access.md\`, \`infra/relay/README.md\`. Followed \`ManagedEndpointProvider.ts\`, \`ManagedEndpointRuntime.ts\`, and shared \`relayClient.ts\`. MIT, Copyright 2026 ${retiredCompanyDisplayName} Inc. Patterns adapted; no source copied at this checkpoint.`,
  },
  {
    path: "LICENSE",
    line: `Copyright (c) 2026 ${retiredCompanyDisplayName} Inc.`,
  },
  // Cubic Bezier time coefficient in the reviewed native Cua patch.
  ...[0, 1].map((axis) => ({
    path: "apps/desktop/patches/cua-driver/0001-spacevibe-native.patch",
    line: `+                            + ${retiredShortName} * self.to.${axis}`,
  })),
];

const approvedVisualAssetDigests = new Map<string, string>();

export interface BrandIdentityFile {
  readonly path: string;
  readonly contents: string;
}

export interface BrandIdentityViolation {
  readonly path: string;
  readonly line: number | null;
  readonly text: string;
}

export interface BrandIdentityBinaryFile {
  readonly path: string;
  readonly contents: Uint8Array;
}

function containsForbiddenIdentity(value: string): boolean {
  return (
    forbiddenPatterns.some((pattern) => pattern.test(value)) || containsRetiredInstallerGuid(value)
  );
}

function findApprovedIdentityLine(
  path: string,
  line: string,
  markdownSection: string | null,
  consumedLines: ReadonlySet<number>,
): number | null {
  const index = approvedIdentityLines.findIndex(
    (approved, candidateIndex) =>
      !consumedLines.has(candidateIndex) &&
      approved.path === path &&
      approved.line === line.trim() &&
      (approved.markdownSection === undefined || approved.markdownSection === markdownSection),
  );
  return index === -1 ? null : index;
}

export function findBrandIdentityViolations(
  files: readonly BrandIdentityFile[],
): BrandIdentityViolation[] {
  const violations: BrandIdentityViolation[] = [];
  for (const file of files) {
    if (containsForbiddenIdentity(file.path)) {
      violations.push({ path: file.path, line: null, text: file.path });
    }
    const consumedLines = new Set<number>();
    let markdownSection: string | null = null;
    for (const [index, line] of file.contents.split(/\r?\n/).entries()) {
      if (/^#{1,2}\s+/.test(line)) markdownSection = line.trim();
      if (!containsForbiddenIdentity(line)) continue;
      const approvedLine = findApprovedIdentityLine(
        file.path,
        line,
        markdownSection,
        consumedLines,
      );
      if (approvedLine !== null) {
        consumedLines.add(approvedLine);
        continue;
      }
      violations.push({ path: file.path, line: index + 1, text: line.trim() });
    }
  }
  return violations;
}

export function findVisualBrandAssetViolations(
  files: readonly BrandIdentityBinaryFile[],
  approvedDigests: ReadonlyMap<string, string> = approvedVisualAssetDigests,
): BrandIdentityViolation[] {
  const filesByPath = new Map(files.map((file) => [file.path, file]));
  const violations: BrandIdentityViolation[] = [];
  for (const [path, approvedDigest] of approvedDigests) {
    const file = filesByPath.get(path);
    if (!file) {
      violations.push({
        path,
        line: null,
        text: "Required visual brand asset is missing.",
      });
      continue;
    }
    const digest = createHash("sha256").update(file.contents).digest("hex");
    if (digest !== approvedDigest) {
      violations.push({
        path,
        line: null,
        text: "Visual brand asset changed; perform a visual identity review before approving it.",
      });
    }
  }
  return violations;
}

export function readTrackedFiles(cwd = process.cwd()): BrandIdentityBinaryFile[] {
  const entries = execFileSync("git", ["ls-files", "--stage", "-z"], {
    cwd,
    encoding: "utf8",
    maxBuffer: 8 * 1024 * 1024,
  })
    .split("\0")
    .filter(Boolean);
  const trackedPaths = entries
    .filter((entry) => !entry.startsWith("160000 "))
    .map((entry) => entry.slice(entry.indexOf("\t") + 1));
  const untrackedPaths = execFileSync("git", ["ls-files", "--others", "--exclude-standard", "-z"], {
    cwd,
    encoding: "utf8",
    maxBuffer: 8 * 1024 * 1024,
  })
    .split("\0")
    .filter(Boolean);
  const paths = [...new Set([...trackedPaths, ...untrackedPaths])];
  return paths.map((path) => ({ path, contents: readFileSync(resolve(cwd, path)) }));
}

function main(): void {
  const trackedFiles = readTrackedFiles();
  const searchableFiles = trackedFiles.map((file) => ({
    path: file.path,
    contents: file.contents.includes(0) ? "" : Buffer.from(file.contents).toString("utf8"),
  }));
  const violations = [
    ...findBrandIdentityViolations(searchableFiles),
    ...findVisualBrandAssetViolations(trackedFiles),
  ];
  if (violations.length === 0) {
    console.log("SpaceVibe identity check passed.");
    return;
  }

  console.error("Retired first-party identity found:");
  for (const violation of violations) {
    const location =
      violation.line === null ? violation.path : `${violation.path}:${violation.line}`;
    console.error(`- ${location}: ${violation.text}`);
  }
  process.exitCode = 1;
}

if (import.meta.main) main();
