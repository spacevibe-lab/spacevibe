// FILE: _chat.settings.tsx
// Purpose: Render the dedicated settings experience with its own section sidebar and grouped panels.
// Layer: Route screen
// Exports: Settings route component for `/settings`

import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { Fragment, type ReactNode, useEffect, useRef } from "react";

import { useAppSettings } from "../appSettings";
import { RemoteAccessPowerSection } from "../components/KeepAwakeControls";
import { RouteInsetSurface } from "../components/RouteInsetSurface";
import { SidebarHeaderNavigationControls } from "../components/SidebarHeaderNavigationControls";
import {
  CHAT_SURFACE_HEADER_HEIGHT_CLASS,
  CHAT_SURFACE_HEADER_PADDING_X_CLASS,
} from "../components/chat/chatHeaderControls";
import {
  CHAT_CONTENT_CARD_CLASS_NAME,
  CHAT_MAIN_VIEWPORT_SHELL_CLASS_NAME,
} from "../components/chat/composerPickerStyles";
import { SettingsComputerPicker } from "../components/hosts/ComputerPicker";
import {
  AdvancedSettingsPanel,
  KeybindingsFileSettingsSection,
} from "../components/settings/AdvancedSettingsPanel";
import { AccountsSettingsPanel } from "../components/settings/accounts/AccountsSettingsPanel";
import { ComputerSettingsPanel } from "../components/settings/ComputerSettingsPanel";
import { ConnectionsSettingsPanel } from "../components/settings/ConnectionsSettingsPanel";
import {
  ArchivedSettingsPanel,
  WorktreesSettingsPanel,
} from "../components/settings/ConversationStorageSettingsPanels";
import {
  AppSnapSettingsPanel,
  NotificationsSettingsPanel,
} from "../components/settings/DesktopSettingsPanels";
import { ExternalMcpSettingsPanel } from "../components/settings/ExternalMcpSettingsPanel";
import {
  KeyboardShortcutsResetButton,
  KeyboardShortcutsSettingsPanel,
} from "../components/settings/KeyboardShortcutsSettingsPanel";
import { McpConnectorsSettingsPanel } from "../components/settings/McpConnectorsSettingsPanel";
import { ModelsSettingsPanel } from "../components/settings/ModelsSettingsPanel";
import { ProvidersSettingsPanel } from "../components/settings/providers/ProvidersSettingsPanel";
import { SkillsPageSection } from "../components/settings/SkillsPageSection";
import { UsageSettingsPanel } from "../components/settings/UsageSettingsPanel";
import { AboutSettingsView } from "../components/settings/views/AboutSettingsView";
import { AppearanceSettingsView } from "../components/settings/views/AppearanceSettingsView";
import { ChatsSettingsView } from "../components/settings/views/ChatsSettingsView";
import { GeneralSettingsView } from "../components/settings/views/GeneralSettingsView";
import { LayoutSettingsView } from "../components/settings/views/LayoutSettingsView";
import { PrivacySettingsView } from "../components/settings/views/PrivacySettingsView";
import { SettingsOverviewView } from "../components/settings/views/SettingsOverviewView";
import { SettingsResetSection } from "../components/settings/views/SettingsResetSection";
import { UsageLimitSettingsSection } from "../components/settings/views/UsageLimitSettingsSection";
import { WorktreeDefaultsSection } from "../components/settings/views/WorktreeDefaultsSection";
import { useDesktopTopBarTrafficLightGutterClassName } from "../hooks/useDesktopTopBarGutter";
import { useSettingsRestoreDefaults } from "../hooks/useSettingsRestoreDefaults";
import { useTranslation } from "../i18n";
import { useSettingsComputerRoute } from "../lib/hosts/settingsComputer";
import { readWorkspaceFrame } from "../lib/hosts/workspaceFrame";
import { pinScrollTarget } from "../lib/pinScrollTarget";
import { cn } from "../lib/utils";
import { isProviderKind } from "../providerOrdering";
import { isHostSettingsSection, type SettingsSectionId } from "../settingsNavigation";
import {
  isComposedSettingsPage,
  resolveSettingsPage,
  resolveSettingsScrollTarget,
  settingsPage,
  settingsPageNavSearch,
  settingsRouteSection,
  settingsSectionBlockId,
  settingsSectionOrder,
} from "../settingsPages";
import { SETTINGS_PAGE_BACKGROUND_CLASS_NAME } from "../settingsPanelStyles";

// ── Route screen ───────────────────────────────────────────────────────────

function SettingsRoute() {
  const search = useSearch({ strict: false }) as Record<string, unknown>;
  const redirecting = useSettingsComputerRoute(settingsRouteSection(search), search);
  return redirecting ? null : <SettingsRouteView />;
}

/** Where each visible section's block sits on its page (its CSS order). */
type SettingsPageLayout = ReadonlyMap<SettingsSectionId, number>;

/**
 * A section's block on its page. Blocks off the page stay mounted but hidden, so their
 * panels keep drafts, request guards and pending mutations for the route's lifetime.
 */
function SettingsSectionBlock(props: {
  layout: SettingsPageLayout;
  section: SettingsSectionId;
  children: ReactNode;
}) {
  const order = props.layout.get(props.section);
  return (
    <div
      id={settingsSectionBlockId(props.section)}
      hidden={order === undefined}
      style={order === undefined ? undefined : { order }}
      className="scroll-mt-6 empty:hidden"
    >
      {props.children}
    </div>
  );
}

function SettingsRouteView() {
  const { t } = useTranslation();
  const isController = !readWorkspaceFrame();
  const routeSearch = useSearch({ strict: false }) as Record<string, unknown>;
  const activePage = settingsPage(resolveSettingsPage(routeSearch));
  const settingsTarget = resolveSettingsScrollTarget(routeSearch);
  const settingsProviderTarget =
    typeof routeSearch.provider === "string" && isProviderKind(routeSearch.provider)
      ? routeSearch.provider
      : null;
  const settingsAccountTarget =
    activePage.sections.includes("accounts") && typeof routeSearch.account === "string"
      ? routeSearch.account
      : null;
  // An open account replaces its page, as it replaced the Accounts page. Otherwise the
  // accounts sit inside the agent cards, so the Accounts block draws nothing on the page. A
  // computer's own frame shows only the sections that computer owns.
  const pageLayout: SettingsPageLayout = new Map(
    (settingsAccountTarget
      ? (["accounts"] as const)
      : activePage.sections.filter((section) => section !== "accounts")
    )
      .filter((section) => isController || isHostSettingsSection(section))
      .map((section, index) => [section, settingsSectionOrder(activePage.id, section, index)]),
  );
  // Chats, Appearance and System mix rows from several sections; their views place their
  // own groups.
  const composedPage = isComposedSettingsPage(activePage.id);
  const isSectionVisible = (section: SettingsSectionId) => pageLayout.has(section);
  const navigate = useNavigate();
  const contentScrollRef = useRef<HTMLDivElement>(null);
  const openAccount = (instanceId: string | null) => {
    void navigate({
      to: "/settings",
      search: (previous) => ({
        ...previous,
        section: "accounts",
        account: instanceId ?? undefined,
        provider: undefined,
        target: undefined,
      }),
    });
  };

  const { settings, defaults, updateSettings, updateSettingsAndWait, resetSettings } =
    useAppSettings();
  const desktopTopBarTrafficLightGutterClassName = useDesktopTopBarTrafficLightGutterClassName();

  const { changedSettingLabels, restoreDefaults, resetEpoch } = useSettingsRestoreDefaults({
    settings,
    defaults,
    updateSettings,
    resetSettings,
  });

  const binding = { settings, defaults, updateSettings };

  // Opening or leaving an account, or opening another page, shows it from the top.
  useEffect(() => {
    if (settingsTarget) return;
    contentScrollRef.current?.scrollTo({ top: 0 });
  }, [activePage.id, settingsAccountTarget, settingsTarget]);

  // Deep links and sidebar search targets all resolve to stable DOM ids in the active panel.
  // On a page the blocks above the target load after the first scroll, so the target is
  // pinned instead of smooth-scrolled toward a spot those blocks then move.
  useEffect(() => {
    if (!settingsTarget) return;
    let release: (() => void) | undefined;
    const frame = window.requestAnimationFrame(() => {
      const target = document.getElementById(settingsTarget);
      const container = contentScrollRef.current;
      if (target && container) release = pinScrollTarget(container, target);
    });
    return () => {
      window.cancelAnimationFrame(frame);
      release?.();
    };
  }, [activePage, settingsTarget]);

  const renderRouteOwnedPanel = (section: SettingsSectionId) => {
    switch (section) {
      case "general":
        return <GeneralSettingsView {...binding} />;
      case "appearance":
        return <AppearanceSettingsView {...binding} />;
      case "layout":
        return <LayoutSettingsView {...binding} />;
      case "behavior":
        return <ChatsSettingsView {...binding} />;
      case "privacy":
        return <PrivacySettingsView />;
      case "about":
        return <AboutSettingsView />;
      case "shortcuts":
        return (
          <div className="space-y-6">
            <KeyboardShortcutsSettingsPanel />
            <KeybindingsFileSettingsSection resetEpoch={resetEpoch} />
          </div>
        );
      case "skills":
        return <SkillsPageSection />;
      case "usage":
        return <UsageSettingsPanel overviewExtra={<UsageLimitSettingsSection {...binding} />} />;
      default:
        return null;
    }
  };

  return (
    <div
      className={cn(
        CHAT_MAIN_VIEWPORT_SHELL_CLASS_NAME,
        SETTINGS_PAGE_BACKGROUND_CLASS_NAME,
        CHAT_CONTENT_CARD_CLASS_NAME,
      )}
    >
      <RouteInsetSurface surfaceClassName={SETTINGS_PAGE_BACKGROUND_CLASS_NAME}>
        {/* Companion sidebar trigger so settings is reachable-and-exitable even when the
          sidebar is collapsed (web/mobile have no global Back arrow). Pinned to the
          card's top-left — at the same header height + traffic-light gutter as the
          chat and route headers — so the collapsed-state toggle sits by the traffic
          lights instead of floating in the centered settings body. It renders nothing
          while the sidebar is open (SidebarHeaderNavigationControls returns null), so it
          adds no navigation chrome in the common (open) state and never shifts the centered
          content (hence absolute, not a layout-occupying header row). Under the workspace
          top bar switch the back and forward arrows show here with the sidebar open too. The strip stays a
          drag-region so the Windows frameless window can be moved by its top edge; the
          caption buttons themselves are a separate fixed cluster (see root route). */}
        <div
          className={cn(
            "drag-region absolute inset-x-0 top-0 z-10 flex items-center",
            CHAT_SURFACE_HEADER_PADDING_X_CLASS,
            CHAT_SURFACE_HEADER_HEIGHT_CLASS,
            desktopTopBarTrafficLightGutterClassName,
          )}
        >
          <div className="pointer-events-auto">
            <SidebarHeaderNavigationControls />
          </div>
        </div>
        <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
          <div ref={contentScrollRef} className="flex-1 overflow-y-auto">
            <div
              className={cn(
                "mx-auto w-full px-6 py-8",
                activePage.id === "tools" || activePage.id === "usage" ? "max-w-4xl" : "max-w-2xl",
              )}
            >
              <SettingsComputerPicker section={settingsRouteSection(routeSearch)} />
              <div className="mb-8 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h1 className="flex items-center gap-2 text-xl font-medium tracking-tight text-foreground">
                    {t(activePage.label)}
                  </h1>
                  {/* Pages carry no description: each group says what it is for. */}
                </div>
                {activePage.id === "shortcuts" ? <KeyboardShortcutsResetButton /> : null}
              </div>

              {/* A block per route-owned section of the page, ordered by the page. */}
              <div className="flex flex-col gap-6">
                {activePage.id === "overview" ? (
                  <SettingsOverviewView
                    settings={settings}
                    updateSettingsAndWait={updateSettingsAndWait}
                    onOpenPage={(page) =>
                      void navigate({
                        to: "/settings",
                        search: (previous) => ({ ...previous, ...settingsPageNavSearch(page) }),
                      })
                    }
                  />
                ) : null}
                {[...pageLayout.keys()].map((section) => {
                  const panel = renderRouteOwnedPanel(section);
                  if (!panel) return null;
                  if (composedPage) return <Fragment key={section}>{panel}</Fragment>;
                  return (
                    <SettingsSectionBlock key={section} layout={pageLayout} section={section}>
                      {panel}
                    </SettingsSectionBlock>
                  );
                })}
                {/* Restore every setting moved from the page header to System › Reset. */}
                {activePage.id === "system" && isController ? (
                  <SettingsResetSection
                    changedCount={changedSettingLabels.length}
                    onRestore={() => void restoreDefaults()}
                  />
                ) : null}
                {/* Devices keeps the remote-access keep-awake that used to sit in General. */}
                {activePage.id === "devices" && isController ? (
                  <div className="empty:hidden" style={{ order: pageLayout.size }}>
                    <RemoteAccessPowerSection />
                  </div>
                ) : null}
                {/* These workflow owners stay mounted so drafts, request guards, and pending
                  mutations retain route lifetime while inactive panels render no DOM. */}
                <SettingsSectionBlock layout={pageLayout} section="notifications">
                  <NotificationsSettingsPanel
                    active={isSectionVisible("notifications")}
                    settings={settings}
                    defaults={defaults}
                    updateSettings={updateSettings}
                  />
                </SettingsSectionBlock>
                <SettingsSectionBlock layout={pageLayout} section="appsnap">
                  <AppSnapSettingsPanel
                    active={isSectionVisible("appsnap")}
                    settings={settings}
                    defaults={defaults}
                    updateSettings={updateSettings}
                  />
                </SettingsSectionBlock>
                <SettingsSectionBlock layout={pageLayout} section="computer">
                  <ComputerSettingsPanel
                    active={isSectionVisible("computer")}
                    settings={settings}
                    defaults={defaults}
                    updateSettings={updateSettings}
                  />
                </SettingsSectionBlock>
                <SettingsSectionBlock layout={pageLayout} section="worktrees">
                  {isController && isSectionVisible("worktrees") ? (
                    <div className="mb-6">
                      <WorktreeDefaultsSection {...binding} />
                    </div>
                  ) : null}
                  <WorktreesSettingsPanel active={isSectionVisible("worktrees")} />
                </SettingsSectionBlock>
                <SettingsSectionBlock layout={pageLayout} section="archived">
                  <ArchivedSettingsPanel active={isSectionVisible("archived")} />
                </SettingsSectionBlock>
                <SettingsSectionBlock layout={pageLayout} section="models">
                  <ModelsSettingsPanel
                    active={isSectionVisible("models")}
                    settings={settings}
                    defaults={defaults}
                    updateSettings={updateSettings}
                    resetEpoch={resetEpoch}
                    part="gitWriting"
                  />
                </SettingsSectionBlock>
                {/* The Models group closes the Agents page, after Skills; it is the same
                      panel drawing its other group. */}
                <div
                  hidden={!pageLayout.has("models")}
                  style={pageLayout.has("models") ? { order: pageLayout.size } : undefined}
                >
                  <ModelsSettingsPanel
                    active={isSectionVisible("models")}
                    settings={settings}
                    defaults={defaults}
                    updateSettings={updateSettings}
                    resetEpoch={resetEpoch}
                    part="models"
                  />
                </div>
                <SettingsSectionBlock layout={pageLayout} section="accounts">
                  <AccountsSettingsPanel
                    active={isSectionVisible("accounts")}
                    accountId={settingsAccountTarget}
                    settings={settings}
                    defaults={defaults}
                    updateSettings={updateSettings}
                    updateSettingsAndWait={updateSettingsAndWait}
                    onOpenAccount={openAccount}
                  />
                </SettingsSectionBlock>
                <SettingsSectionBlock layout={pageLayout} section="providers">
                  <ProvidersSettingsPanel
                    active={isSectionVisible("providers")}
                    providerTarget={settingsProviderTarget}
                    settings={settings}
                    defaults={defaults}
                    updateSettings={updateSettings}
                    updateSettingsAndWait={updateSettingsAndWait}
                    resetEpoch={resetEpoch}
                    onOpenAccount={openAccount}
                  />
                </SettingsSectionBlock>
                <SettingsSectionBlock layout={pageLayout} section="connectors">
                  <McpConnectorsSettingsPanel active={isSectionVisible("connectors")} />
                </SettingsSectionBlock>
                <SettingsSectionBlock layout={pageLayout} section="integrations">
                  <ExternalMcpSettingsPanel active={isSectionVisible("integrations")} />
                </SettingsSectionBlock>
                <SettingsSectionBlock layout={pageLayout} section="connections">
                  <ConnectionsSettingsPanel active={isSectionVisible("connections")} />
                </SettingsSectionBlock>
                <SettingsSectionBlock layout={pageLayout} section="advanced">
                  <AdvancedSettingsPanel
                    active={isSectionVisible("advanced")}
                    resetEpoch={resetEpoch}
                  />
                </SettingsSectionBlock>
              </div>
            </div>
          </div>
        </div>
      </RouteInsetSurface>
    </div>
  );
}

export const Route = createFileRoute("/_chat/settings")({
  component: SettingsRoute,
});
