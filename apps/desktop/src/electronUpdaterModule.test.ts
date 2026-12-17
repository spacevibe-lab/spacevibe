// FILE: electronUpdaterModule.test.ts
// Purpose: Verifies electron-updater loads with its autoUpdater export across the ESM/CommonJS boundary.
// Layer: Desktop update tests

import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { type ElectronUpdaterModule, resolveElectronUpdaterModule } from "./electronUpdaterModule";

const HELPER_URL = new URL("./electronUpdaterModule.ts", import.meta.url).href;
const DESKTOP_DIR = fileURLToPath(new URL("..", import.meta.url));

describe("importElectronUpdater", () => {
  it("exposes the autoUpdater getter under Node's own ESM loader, as the packaged app loads it", () => {
    // Vitest rewrites CommonJS interop and would hide the bug, so load the helper in plain Node.
    // Read the descriptor, not the value: the getter builds a platform updater that needs Electron.
    const script = `
      const { importElectronUpdater } = await import(${JSON.stringify(HELPER_URL)});
      const updater = await importElectronUpdater();
      console.log(JSON.stringify({
        autoUpdaterGetter: typeof Object.getOwnPropertyDescriptor(updater, "autoUpdater")?.get,
        baseUpdater: typeof updater.BaseUpdater,
        cancellationToken: typeof updater.CancellationToken,
      }));
    `;
    const output = execFileSync(process.execPath, ["--input-type=module", "-e", script], {
      cwd: DESKTOP_DIR,
      encoding: "utf8",
      // Keep the child's warnings out of the run; a failure still carries its stderr.
      stdio: ["ignore", "pipe", "pipe"],
    });

    expect(JSON.parse(output.trim())).toEqual({
      autoUpdaterGetter: "function",
      baseUpdater: "function",
      cancellationToken: "function",
    });
  });
});

describe("resolveElectronUpdaterModule", () => {
  it("keeps a namespace that already carries autoUpdater", () => {
    const namespace = {
      autoUpdater: {},
      BaseUpdater: class {},
    } as unknown as ElectronUpdaterModule;

    expect(resolveElectronUpdaterModule(namespace)).toBe(namespace);
  });

  it("takes the CommonJS exports on default when the namespace lacks autoUpdater", () => {
    const commonJsExports = { autoUpdater: {}, BaseUpdater: class {} };
    const namespace = {
      default: commonJsExports,
      BaseUpdater: commonJsExports.BaseUpdater,
    } as unknown as ElectronUpdaterModule;

    expect(resolveElectronUpdaterModule(namespace)).toBe(commonJsExports);
  });

  it("fails loudly when neither the namespace nor its default carries autoUpdater", () => {
    const namespace = { default: { BaseUpdater: class {} } } as unknown as ElectronUpdaterModule;

    expect(() => resolveElectronUpdaterModule(namespace)).toThrow(
      "electron-updater did not export autoUpdater.",
    );
  });
});
