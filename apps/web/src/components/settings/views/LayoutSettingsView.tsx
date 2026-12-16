// FILE: LayoutSettingsView.tsx
// Purpose: Settings › Layout: what the sidebar, the chat top bar, and the Environment panel show.
// Layer: Settings view
// Exports: LayoutSettingsView

import { type AppSettingsBinding } from "~/appSettings";
import { GROUPS_ON } from "~/betaFeatures";
import { BooleanSettingRow, BooleanSettingToggle } from "~/components/settings/BooleanSettingRow";
import { SettingResetButton, SettingsSelectControl } from "~/components/settings/SettingControls";
import {
  SettingsRow,
  SettingsSection,
  SettingsToggleGroup,
} from "~/components/settings/SettingsPanelPrimitives";
import { SelectItem } from "~/components/ui/select";
import { SettingsPageBlock } from "~/components/settings/SettingsPageBlock";
import { useWorkspaceTopBarEnabled } from "~/featureFlags";
import { useTranslation } from "~/i18n";
import { SETTINGS_TARGETS } from "~/settingsNavigation";
import { settingsSectionBlockId } from "~/settingsPages";

const SIDEBAR_PROJECT_SORT_ORDER_LABELS = {
  updated_at: "settings:sortLabels_recentlyActive",
  created_at: "settings:sortLabels_recentlyAdded",
  manual: "settings:sortLabels_manualOrder",
} as const;

const SIDEBAR_THREAD_SORT_ORDER_LABELS = {
  updated_at: "settings:sortLabels_recentlyActive",
  created_at: "settings:sortLabels_newestFirst",
} as const;

export function LayoutSettingsView(
  props: AppSettingsBinding & {
    /**
     * "page" draws the Appearance page's Sidebar, Chat header and Environment groups
     * (`settings-pages` switch); Appearance draws the others.
     */
    readonly layout?: "page";
  },
) {
  const { layout, ...binding } = props;
  const page = layout === "page";
  const { settings, defaults, updateSettings } = binding;
  const { t } = useTranslation();
  // The new top bar has no Hand off or Project actions button, so on a page their switches
  // go while it is on (workspace redesign D53); the old page keeps them.
  const workspaceTopBar = useWorkspaceTopBarEnabled();
  const projectOrderRow = (
    <SettingsRow
      id="setting-project-order"
      title="settings:general_projectOrder"
      description={page ? undefined : "settings:controlsHowProjectsAreArrangedInTheMainSidebar"}
      resetAction={
        settings.sidebarProjectSortOrder !== defaults.sidebarProjectSortOrder ? (
          <SettingResetButton
            label={t("settings:projectOrder")}
            onClick={() =>
              updateSettings({
                sidebarProjectSortOrder: defaults.sidebarProjectSortOrder,
              })
            }
          />
        ) : null
      }
      control={
        <SettingsSelectControl
          value={settings.sidebarProjectSortOrder}
          onValueChange={(value) => {
            if (value !== "updated_at" && value !== "created_at" && value !== "manual") {
              return;
            }
            updateSettings({ sidebarProjectSortOrder: value });
          }}
          ariaLabel={t("settings:changed_projectSortOrder")}
          valueContent={t(SIDEBAR_PROJECT_SORT_ORDER_LABELS[settings.sidebarProjectSortOrder])}
        >
          <SelectItem hideIndicator value="updated_at">
            {t(SIDEBAR_PROJECT_SORT_ORDER_LABELS.updated_at)}
          </SelectItem>
          <SelectItem hideIndicator value="created_at">
            {t(SIDEBAR_PROJECT_SORT_ORDER_LABELS.created_at)}
          </SelectItem>
          <SelectItem hideIndicator value="manual">
            {t(SIDEBAR_PROJECT_SORT_ORDER_LABELS.manual)}
          </SelectItem>
        </SettingsSelectControl>
      }
    />
  );
  const threadOrderRow = (
    <SettingsRow
      id="setting-thread-order"
      title="settings:general_threadOrder"
      description={page ? undefined : "settings:controlsHowThreadsAreArrangedInsideEachProjectIn"}
      resetAction={
        settings.sidebarThreadSortOrder !== defaults.sidebarThreadSortOrder ? (
          <SettingResetButton
            label={t("settings:threadOrder")}
            onClick={() =>
              updateSettings({
                sidebarThreadSortOrder: defaults.sidebarThreadSortOrder,
              })
            }
          />
        ) : null
      }
      control={
        <SettingsSelectControl
          value={settings.sidebarThreadSortOrder}
          onValueChange={(value) => {
            if (value !== "updated_at" && value !== "created_at") {
              return;
            }
            updateSettings({ sidebarThreadSortOrder: value });
          }}
          ariaLabel={t("settings:changed_threadSortOrder")}
          valueContent={t(SIDEBAR_THREAD_SORT_ORDER_LABELS[settings.sidebarThreadSortOrder])}
        >
          <SelectItem hideIndicator value="updated_at">
            {t(SIDEBAR_THREAD_SORT_ORDER_LABELS.updated_at)}
          </SelectItem>
          <SelectItem hideIndicator value="created_at">
            {t(SIDEBAR_THREAD_SORT_ORDER_LABELS.created_at)}
          </SelectItem>
        </SettingsSelectControl>
      }
    />
  );
  const workingAndUnreadOnTopRow = (
    <BooleanSettingRow
      {...binding}
      id="setting-working-and-unread-on-top"
      settingKey="sidebarThreadAttentionFirst"
      title="workspace:workingAndUnreadOnTop"
      description={
        page ? undefined : "settings:withRecentlyActiveOrderMoveWorkingAndUnreadThreads2"
      }
      resetLabel="settings:workingAndUnreadOnTop"
      ariaLabel="settings:moveWorkingAndUnreadThreadsToTheTopOf"
    />
  );
  const chatsRow = (
    <BooleanSettingRow
      {...binding}
      id="setting-chats"
      settingKey="showChatsSection"
      title="workspace:general_chats"
      description={
        page
          ? "settings:appearance_chatsHint"
          : "settings:showTheStandaloneChatsListInTheSidebarFooter"
      }
      resetLabel="settings:chatsSection"
      ariaLabel="settings:showTheChatsSectionInTheSidebar"
    />
  );
  const hubsRow = GROUPS_ON ? (
    <BooleanSettingRow
      {...binding}
      id="setting-hubs"
      settingKey="showGroupsSection"
      title="common:hubs"
      description={page ? undefined : "settings:showTheHubsTabInTheSidebarSwitcher"}
      resetLabel="settings:hubsSection2"
      ariaLabel="settings:showTheHubsSectionInTheSidebar"
    />
  ) : null;
  const automationRunsRow = (
    <BooleanSettingRow
      {...binding}
      id="setting-automation-runs"
      settingKey="showAutomationRunThreads"
      title="settings:automationRuns"
      description={
        page ? undefined : "settings:showTheThreadEachStandaloneAutomationRunCreatesRuns"
      }
      resetLabel="settings:automationRuns2"
      ariaLabel="settings:showAutomationRunThreadsInTheSidebar"
    />
  );
  const childThreadsRow = (
    <BooleanSettingRow
      {...binding}
      id="setting-nest-child-threads"
      settingKey="nestAgentCreatedThreads"
      title="settings:childThreads"
      description={page ? undefined : "settings:nestAgentCreatedThreadsDescription"}
      resetLabel="settings:childThreadsReset"
      ariaLabel="settings:nestAgentCreatedThreadsAria"
    />
  );
  const openByDefaultRow = (
    <BooleanSettingRow
      {...binding}
      id="setting-open-by-default"
      settingKey="environmentPanelDefaultOpen"
      title="settings:openByDefault"
      description={
        page ? undefined : "settings:openTheChatEnvironmentPanelAutomaticallyOnNormalThreads2"
      }
      resetLabel="settings:environmentPanelDefaultOpen"
      ariaLabel="settings:openTheEnvironmentPanelByDefaultOnNormalThreads"
    />
  );
  const codeAndStatusToggles = (
    <>
      <BooleanSettingToggle
        {...binding}
        id="setting-subagents"
        settingKey="showEnvironmentSubagents"
        title="chat:subagents"
        description="settings:showACompactSummaryOfTheChatSSubagents"
        ariaLabel="settings:showTheSubagentsSectionInTheEnvironmentPanel"
      />

      <BooleanSettingToggle
        {...binding}
        id="setting-usage"
        settingKey="showEnvironmentUsage"
        title="chat:general_usage"
        description="settings:showTheProviderUsageRowInTheChatEnvironment"
        ariaLabel="settings:showTheUsageSectionInTheEnvironmentPanel"
      />

      <BooleanSettingToggle
        {...binding}
        id="setting-repository"
        settingKey="showEnvironmentRepository"
        title="git:general_repository"
        description="settings:showTheGitHubRepositoryLinkInTheChatEnvironment2"
        ariaLabel="settings:showTheRepositorySectionInTheEnvironmentPanel"
      />

      <BooleanSettingToggle
        {...binding}
        id="setting-pull-request"
        settingKey="showEnvironmentPullRequest"
        title="git:general_environmentPullRequest"
        description="settings:showTheOpenPullRequestCIChecksAndReview2"
        ariaLabel="settings:showThePullRequestSectionInTheEnvironmentPanel"
      />

      <BooleanSettingToggle
        {...binding}
        id="setting-editor"
        settingKey="showEnvironmentEditor"
        title="chat:general_editor"
        description="settings:showTheEditorSectionInAppEditorViewAnd2"
        ariaLabel="settings:showTheEditorSectionInTheEnvironmentPanel"
      />

      <BooleanSettingToggle
        {...binding}
        id="setting-actions"
        settingKey="showEnvironmentActions"
        title="workspace:actions"
        description="settings:environmentActionsDescription"
        ariaLabel="settings:environmentActionsLabel"
      />
    </>
  );
  const contextAndNotesToggles = (
    <>
      <BooleanSettingToggle
        {...binding}
        id="setting-recap"
        settingKey="showEnvironmentRecap"
        title="chat:recap_label"
        description="settings:showTheAutoGeneratedChatRecapInTheEnvironment"
        ariaLabel="settings:showTheRecapSectionInTheEnvironmentPanel"
      />

      <BooleanSettingToggle
        {...binding}
        id="setting-pinned-messages"
        settingKey="showEnvironmentPinned"
        title="settings:general_pinnedMessages"
        description="settings:showThePinnedMessagesChecklistInTheEnvironmentPanel"
        ariaLabel="settings:showThePinnedMessagesSectionInTheEnvironmentPanel"
      />

      <BooleanSettingToggle
        {...binding}
        id="setting-project-instructions"
        settingKey="showEnvironmentInstructions"
        title="workspace:general_projectInstructions"
        description="settings:showProjectLevelInstructionsInTheEnvironmentPanel"
        ariaLabel="settings:showTheProjectInstructionsSectionInTheEnvironmentPanel"
      />

      <BooleanSettingToggle
        {...binding}
        id="setting-notepad"
        settingKey="showEnvironmentNotepad"
        title="chat:general_notepad"
        description="settings:showThePerThreadNotepadInTheEnvironmentPanel"
        ariaLabel="settings:showTheNotepadSectionInTheEnvironmentPanel"
      />
    </>
  );
  const threadTabsRow = (
    <BooleanSettingRow
      {...binding}
      id="setting-thread-tabs"
      settingKey="showOpenThreadTabs"
      title="settings:threadTabs"
      description={
        page
          ? "settings:appearance_threadTabsHint"
          : "settings:showOpenThreadsAsTabsInTheChatHeader2"
      }
      resetLabel="settings:threadTabs2"
      ariaLabel="settings:showOpenThreadsAsTabsInTheChatHeader"
    />
  );
  const handOffRow = (
    <BooleanSettingRow
      {...binding}
      id="setting-hand-off"
      settingKey="showHeaderHandoff"
      title="common:header_handOff"
      description={page ? undefined : "settings:headerHandoffDescription"}
      resetLabel="settings:headerHandoffReset"
      ariaLabel="settings:headerHandoffLabel"
    />
  );
  const projectActionsRow = (
    <BooleanSettingRow
      {...binding}
      id="setting-project-actions"
      settingKey="showHeaderActions"
      title="workspace:projectActions"
      description={page ? undefined : "settings:headerActionsDescription"}
      resetLabel="settings:headerActionsReset"
      ariaLabel="settings:headerActionsLabel"
    />
  );
  const openSimulatorRow = (
    <BooleanSettingRow
      {...binding}
      id="setting-automatically-open-simulator"
      settingKey="autoOpenDevicePane"
      title="settings:automaticallyOpenSimulator"
      description={page ? undefined : "settings:openTheIOSSimulatorPaneWhenAnAgentUses"}
      resetLabel="settings:automaticallyOpenSimulator2"
      ariaLabel="settings:automaticallyOpenSimulator"
    />
  );

  if (page) {
    return (
      <>
        <SettingsPageBlock page="appearance" block="sidebar" id={settingsSectionBlockId("layout")}>
          <SettingsSection
            title="settings:appearance_sidebar"
            description="settings:appearance_sidebarHint"
            divided={false}
          >
            {chatsRow}
            {hubsRow}
            {automationRunsRow}
            {childThreadsRow}
            {projectOrderRow}
            {threadOrderRow}
            {workingAndUnreadOnTopRow}
          </SettingsSection>
        </SettingsPageBlock>
        <SettingsPageBlock page="appearance" block="chatHeader">
          <SettingsSection title="settings:appearance_chatHeader" divided={false}>
            {threadTabsRow}
            {workspaceTopBar ? null : handOffRow}
            {workspaceTopBar ? null : projectActionsRow}
          </SettingsSection>
        </SettingsPageBlock>
        <SettingsPageBlock
          page="appearance"
          block="environment"
          id={SETTINGS_TARGETS.environmentPanel}
        >
          <SettingsSection
            title="settings:appearance_environment"
            description="settings:appearance_environmentHint"
            divided={false}
          >
            <SettingsToggleGroup title="settings:appearance_sections">
              {codeAndStatusToggles}
              {contextAndNotesToggles}
            </SettingsToggleGroup>
            {openByDefaultRow}
            {openSimulatorRow}
          </SettingsSection>
        </SettingsPageBlock>
      </>
    );
  }

  return (
    <div className="space-y-6">
      <SettingsSection title="settings:general_sidebarOrganization">
        {projectOrderRow}
        {threadOrderRow}
        {workingAndUnreadOnTopRow}
      </SettingsSection>

      <SettingsSection title="settings:general_sidebarSections">
        {chatsRow}
        {hubsRow}
        {automationRunsRow}
        {childThreadsRow}
      </SettingsSection>

      <div id={SETTINGS_TARGETS.environmentPanel}>
        <SettingsSection title="settings:environmentPanel">
          {openByDefaultRow}
          <SettingsToggleGroup title="settings:codeAndStatus">
            {codeAndStatusToggles}
          </SettingsToggleGroup>
          <SettingsToggleGroup title="settings:contextAndNotes">
            {contextAndNotesToggles}
          </SettingsToggleGroup>
        </SettingsSection>
      </div>

      <SettingsSection title="settings:chatTopBar">
        {threadTabsRow}
        {handOffRow}
        {projectActionsRow}
      </SettingsSection>

      <SettingsSection title="settings:layout_opensOnItsOwn">{openSimulatorRow}</SettingsSection>
    </div>
  );
}
