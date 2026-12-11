import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// UI text follows the size chosen in Settings: use the `text-ui*` / `text-chat*`
// tokens from index.css, never fixed Tailwind sizes (see DESIGN.md). Legacy files
// below are ratcheted per file: counts may shrink and must be lowered here, never grow.
const ALLOWED_LEGACY_FIXED_TEXT_SIZES: Readonly<Record<string, number>> = {
  "components/BrowserPanel.tsx": 2,
  "components/DesktopWindowControls.tsx": 1,
  "components/ShortcutsDialog.tsx": 1,
  "components/Sidebar.tsx": 1,
  "components/WorkspaceFilePreview.tsx": 1,
  "components/device/DeviceScreenStates.tsx": 1,
  "components/settings/ExternalMcpSettingsPanel.tsx": 2,
  "confirmDialogFallback.ts": 1,
  "routes/__root.tsx": 1,
};

const FIXED_TEXT_SIZE = /(?<![\w[-])text-(?:xs|sm|base|\[(?:9|1[0-4])(?:\.5)?px\])(?![\w-])/g;
const LONG_FORM_TOKEN = /text-\[length:var\(--app-font-size-/g;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "__screenshots__" ? [] : sourceFiles(path);
    if (!/\.tsx?$/.test(entry.name) || /\.(test|browser)\.tsx?$/.test(entry.name)) return [];
    return [path];
  });
}

describe("UI font sizes", () => {
  const srcDir = import.meta.dirname;
  const files = sourceFiles(srcDir).map((path) => ({
    path: relative(srcDir, path).replaceAll("\\", "/"),
    code: readFileSync(path, "utf8")
      .split("\n")
      .filter((line) => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(line))
      .join("\n"),
  }));

  it("enforces a per-file ratchet for fixed Tailwind text sizes", () => {
    const countsByFile = new Map<string, string[]>();
    for (const { path, code } of files) {
      const matches = [...code.matchAll(FIXED_TEXT_SIZE)].map((match) => match[0]);
      if (matches.length > 0) countsByFile.set(path, matches);
    }

    const errors: string[] = [];
    for (const [path, matches] of countsByFile) {
      const allowed = ALLOWED_LEGACY_FIXED_TEXT_SIZES[path] ?? 0;
      if (matches.length > allowed) {
        errors.push(
          `${path}: found ${matches.length} fixed text size(s) (allowed ${allowed}): ${matches.join(", ")}`,
        );
      }
    }
    for (const [path, allowed] of Object.entries(ALLOWED_LEGACY_FIXED_TEXT_SIZES)) {
      const actual = countsByFile.get(path)?.length ?? 0;
      if (actual < allowed) {
        errors.push(
          `${path}: decreased from ${allowed} to ${actual}; lower ALLOWED_LEGACY_FIXED_TEXT_SIZES in src/uiFontSize.test.ts`,
        );
      }
    }

    expect(
      errors,
      `Use text-ui / text-ui-sm / text-ui-xs / text-ui-lg instead of fixed sizes:\n${errors.join("\n")}`,
    ).toEqual([]);
  });

  it("uses the short text-ui* tokens instead of the long var() form", () => {
    const hits = files.filter(({ code }) => LONG_FORM_TOKEN.test(code)).map(({ path }) => path);
    expect(hits).toEqual([]);
  });
});
