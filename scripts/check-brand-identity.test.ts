import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  findBrandIdentityViolations,
  findVisualBrandAssetViolations,
  readTrackedFiles,
} from "./check-brand-identity";

const characters = (...codes: number[]): string => String.fromCharCode(...codes);
const shortName = characters(116, 51);
const firstName = `${shortName}${characters(99, 111, 100, 101)}`;
const firstDisplayName = characters(84, 51, 67, 111, 100, 101);
const secondName = characters(100, 112, 99, 111, 100, 101);
const thirdName = characters(115, 121, 110, 97, 114, 97);
const thirdDisplayName = characters(83, 121, 110, 97, 114, 97);
const thirdGithubOwner = `${characters(69, 109, 97, 110, 117, 101, 108, 101)}-web04`;
const companyDisplayName = `${characters(84, 51)} ${characters(84, 111, 111, 108, 115)}`;
const legalNotice = `Copyright (c) 2026 ${companyDisplayName} Inc.`;
const originsAttribution = `SpaceVibe builds on the MIT-licensed [${thirdDisplayName}](https://github.com/${thirdGithubOwner}/${thirdName}) and [${firstDisplayName}](https://github.com/pingdotgg/${firstName}) open-source codebases, developed independently with its own branding, infrastructure, packaging, and product direction.`;

describe("brand identity guard", () => {
  it("keeps upstream remote provenance scoped to one exact attribution", () => {
    const path = "docs/implementation/cloudflare-remote/UPSTREAM-COMPATIBILITY.md";
    const section = "# Upstream managed-connection compatibility";
    const attribution = `Read-only upstream: [upstream repository](https://github.com/pingdotgg/${firstName}/tree/d15210cd3da79f9a1a495a6309d912d76362a046), commit \`d15210cd3da79f9a1a495a6309d912d76362a046\`, 2026-09-28. Required references read: \`docs/internals/${shortName}-connect.md\`, \`docs/operations/connect-setup.md\`, \`docs/user/remote-access.md\`, \`infra/relay/README.md\`. Followed \`ManagedEndpointProvider.ts\`, \`ManagedEndpointRuntime.ts\`, and shared \`relayClient.ts\`. MIT, Copyright 2026 ${companyDisplayName} Inc. Patterns adapted; no source copied at this checkpoint.`;
    expect(findBrandIdentityViolations([{ path, contents: `${section}\n${attribution}` }])).toEqual(
      [],
    );
    expect(
      findBrandIdentityViolations([
        { path, contents: `${section}\n${attribution}\n${attribution}` },
      ]),
    ).toHaveLength(1);
    expect(
      findBrandIdentityViolations([
        { path: "docs/product.md", contents: `${section}\n${attribution}` },
      ]),
    ).toHaveLength(1);
    expect(
      findBrandIdentityViolations([
        { path, contents: `${section}\n${attribution}\nWelcome to ${firstDisplayName}` },
      ]),
    ).toHaveLength(1);
  });

  it("scans owned files while ignoring initialized and absent gitlinks", () => {
    const cwd = mkdtempSync(join(tmpdir(), "spacevibe-brand-"));
    const git = (...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
    try {
      git("init", "--quiet");
      const path = "source with spaces.ts";
      writeFileSync(join(cwd, path), `const value = "${secondName}:state";`);
      git("add", "--", path);
      const oid = git("hash-object", "-w", path);
      git("update-index", "--add", "--cacheinfo", `160000,${oid},nested`);
      git("update-index", "--add", "--cacheinfo", `160000,${oid},absent`);
      mkdirSync(join(cwd, "nested"));
      writeFileSync(join(cwd, "nested", "outside.ts"), firstName);

      const files = readTrackedFiles(cwd);
      expect(files.map((file) => file.path)).toEqual([path]);
      expect(
        findBrandIdentityViolations(
          files.map((file) => ({ ...file, contents: Buffer.from(file.contents).toString("utf8") })),
        ),
      ).toHaveLength(1);

      rmSync(join(cwd, path));
      expect(() => readTrackedFiles(cwd)).toThrow();
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it("scans untracked files while respecting gitignore", () => {
    const cwd = mkdtempSync(join(tmpdir(), "spacevibe-brand-untracked-"));
    const git = (...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
    try {
      git("init", "--quiet");
      writeFileSync(join(cwd, ".gitignore"), "ignored.ts\n");
      writeFileSync(join(cwd, "untracked.ts"), firstName);
      writeFileSync(join(cwd, "ignored.ts"), firstName);

      const files = readTrackedFiles(cwd);
      expect(files.map((file) => file.path).toSorted()).toEqual([".gitignore", "untracked.ts"]);
      expect(
        findBrandIdentityViolations(
          files.map((file) => ({ ...file, contents: Buffer.from(file.contents).toString("utf8") })),
        ),
      ).toHaveLength(1);
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it("detects retired names in paths and text", () => {
    const violations = findBrandIdentityViolations([
      { path: `docs/${firstName}.md`, contents: "SpaceVibe" },
      { path: "source.ts", contents: `const value = "${secondName}:state";` },
      { path: "legacy.ts", contents: `const scope = "@${thirdName}/contracts";` },
    ]);
    expect(violations).toHaveLength(3);
  });

  it("rejects Windows installer GUIDs the retired upstream app still ships", () => {
    // Split so this file does not hold the GUIDs the guard looks for.
    const stableGuid = ["368107a8", "afe6-5db5-ab3b-d4f331684868"].join("-");
    const betaGuid = ["a8e63b48", "d4f3-4db5-9e12-368107afe65d"].join("-");
    const remoteGuid = ["7639a24e", "c753-4f4c-b4e3-37b259bdc793"].join("-");
    const violations = findBrandIdentityViolations([
      { path: "stable.ts", contents: `export const GUID = "${stableGuid}";` },
      { path: "beta.md", contents: `Windows installer GUID: \`${betaGuid.toUpperCase()}\`` },
      { path: "remote.nsh", contents: `!define APP_GUID "{${remoteGuid}}"` },
    ]);
    expect(violations.map((violation) => violation.path)).toEqual([
      "stable.ts",
      "beta.md",
      "remote.nsh",
    ]);
    expect(
      findBrandIdentityViolations([
        { path: "current.ts", contents: 'const GUID = "3604b1d3-98be-43be-86ea-845f4074536c";' },
      ]),
    ).toEqual([]);
  });

  it("does not match ordinary numeric type names or canonical SpaceVibe text", () => {
    expect(
      findBrandIdentityViolations([
        { path: "source.ts", contents: "const value = new Uint32Array(); // SpaceVibe" },
      ]),
    ).toEqual([]);
  });

  it("allows the exact legal attribution once in LICENSE", () => {
    expect(findBrandIdentityViolations([{ path: "LICENSE", contents: legalNotice }])).toEqual([]);
    expect(
      findBrandIdentityViolations([{ path: "docs/license-copy.md", contents: legalNotice }]),
    ).toHaveLength(1);
    expect(
      findBrandIdentityViolations([
        { path: "LICENSE", contents: `${legalNotice}\n${legalNotice}` },
      ]),
    ).toHaveLength(1);
  });

  it("rejects upstream attribution outside LICENSE, including a README Origins section", () => {
    expect(
      findBrandIdentityViolations([
        { path: "README.md", contents: `## Origins\n\n${originsAttribution}` },
      ]),
    ).toHaveLength(1);
    expect(
      findBrandIdentityViolations([{ path: "docs/about.md", contents: originsAttribution }]),
    ).toHaveLength(1);
  });

  it("allows only the two reviewed cubic expressions in the native patch", () => {
    const path = "apps/desktop/patches/cua-driver/0001-spacevibe-native.patch";
    const firstExpression = `+                            + ${shortName} * self.to.0`;
    const expressions = [firstExpression, firstExpression.replace("self.to.0", "self.to.1")];
    expect(findBrandIdentityViolations([{ path, contents: expressions.join("\n") }])).toEqual([]);
    for (const contents of [
      `${firstExpression}\n${firstExpression}`,
      firstExpression.replace("self.to.0", "self.from.0"),
      `${firstExpression} // ${firstName}`,
      `${expressions.join("\n")}\n+ ${thirdName}`,
    ]) {
      expect(findBrandIdentityViolations([{ path, contents }])).toHaveLength(1);
    }
    expect(
      findBrandIdentityViolations([
        { path: "apps/desktop/patches/cua-driver/other.patch", contents: expressions.join("\n") },
      ]),
    ).toHaveLength(2);
  });

  it("requires user-facing raster assets to match a visually approved digest", () => {
    const approvedContents = new TextEncoder().encode("approved SpaceVibe screenshot");
    const approvedDigest = createHash("sha256").update(approvedContents).digest("hex");
    const approvedDigests = new Map([["screenshot.jpeg", approvedDigest]]);

    expect(
      findVisualBrandAssetViolations(
        [{ path: "screenshot.jpeg", contents: approvedContents }],
        approvedDigests,
      ),
    ).toEqual([]);
    expect(
      findVisualBrandAssetViolations(
        [{ path: "screenshot.jpeg", contents: new TextEncoder().encode("changed") }],
        approvedDigests,
      ),
    ).toHaveLength(1);
    expect(findVisualBrandAssetViolations([], approvedDigests)).toHaveLength(1);
  });
});
