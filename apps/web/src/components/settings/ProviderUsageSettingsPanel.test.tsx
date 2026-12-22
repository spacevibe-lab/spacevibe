import { DEFAULT_SERVER_SETTINGS, type ServerSettings } from "@spacevibe/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { serverQueryKeys } from "~/lib/serverReactQuery";
import { ProviderUsageSettingsPanel } from "./ProviderUsageSettingsPanel";

const appSettings = vi.hoisted(() => ({
  disabledProviders: [] as string[],
  railUsageProviders: [] as string[],
}));
vi.mock("~/appSettings", () => ({
  useAppSettings: () => ({
    settings: appSettings,
    updateSettings: vi.fn(),
  }),
}));

function render(settings: ServerSettings = DEFAULT_SERVER_SETTINGS) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  queryClient.setQueryData(serverQueryKeys.settings(), settings);
  return renderToStaticMarkup(
    <QueryClientProvider client={queryClient}>
      <ProviderUsageSettingsPanel />
    </QueryClientProvider>,
  );
}

describe("ProviderUsageSettingsPanel", () => {
  it("does not let globally disabled saved accounts use the visible account limit", () => {
    const saved = ["codex", "claudeAgent", "cursor", "antigravity"];
    appSettings.disabledProviders = saved;
    appSettings.railUsageProviders = saved;
    try {
      const markup = render();
      const switchMarkup = markup.match(
        /<[^>]+aria-label="Show OpenCode usage at the bottom of the sidebar"[^>]*>/u,
      )?.[0];
      expect(switchMarkup).toBeDefined();
      expect(switchMarkup).not.toMatch(/\sdata-disabled=/u);
      expect(appSettings.railUsageProviders).toEqual(saved);
    } finally {
      appSettings.disabledProviders = [];
      appSettings.railUsageProviders = [];
    }
  });

  it("hides globally disabled accounts' switches", () => {
    appSettings.disabledProviders = ["codex"];
    try {
      const markup = render();
      expect(markup).not.toContain("Show Codex usage at the bottom of the sidebar");
      expect(markup).toContain("Show Claude usage at the bottom of the sidebar");
    } finally {
      appSettings.disabledProviders = [];
    }
  });

  it("names each account on its sidebar switch", () => {
    const markup = render({
      ...DEFAULT_SERVER_SETTINGS,
      providerInstances: {
        claude_work: { driver: "claudeAgent", displayName: "Research account" },
      },
    });

    expect(markup).toContain("Show Claude · Default account usage at the bottom of the sidebar");
    expect(markup).toContain("Show Claude · Research account usage at the bottom of the sidebar");
  });
});
