// FILE: electronUpdaterModule.ts
// Purpose: Loads electron-updater so its `autoUpdater` export survives the ESM/CommonJS boundary.
// Layer: Desktop update utility
// Exports: ElectronUpdaterModule, resolveElectronUpdaterModule, importElectronUpdater

import type * as ElectronUpdater from "electron-updater";

export type ElectronUpdaterModule = typeof ElectronUpdater;

/**
 * electron-updater is CommonJS and defines `autoUpdater` as a lazy getter, which Node's ESM
 * loader cannot detect when it builds named exports. A dynamic `import()` therefore returns a
 * namespace without `autoUpdater`, and the full CommonJS exports object sits on `default`.
 * Prefer that object so every export, the getter included, is reachable.
 */
export function resolveElectronUpdaterModule(
  namespace: ElectronUpdaterModule,
): ElectronUpdaterModule {
  const commonJsExports: unknown = (namespace as { readonly default?: unknown }).default;
  if (
    commonJsExports !== null &&
    typeof commonJsExports === "object" &&
    "autoUpdater" in commonJsExports
  ) {
    return commonJsExports as ElectronUpdaterModule;
  }
  if (!("autoUpdater" in namespace)) {
    throw new Error("electron-updater did not export autoUpdater.");
  }
  return namespace;
}

export async function importElectronUpdater(): Promise<ElectronUpdaterModule> {
  return resolveElectronUpdaterModule(await import("electron-updater"));
}
