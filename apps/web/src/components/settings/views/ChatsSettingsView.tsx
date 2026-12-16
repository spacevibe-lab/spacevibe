// FILE: ChatsSettingsView.tsx
// Purpose: Settings › Chats: composer and conversation behavior, code review defaults, confirmations.
// Layer: Settings view
// Exports: ChatsSettingsView

import {
  type SidechatExpiry,
  THREAD_TITLE_MAX_WORDS_OPTIONS,
  type ThreadTitleMaxWords,
} from "@spacevibe/contracts";
import {
  type AppSettingsBinding,
  type ChatWorkDensity,
  type FollowUpBehavior,
  type GitHubLinkOpenTarget,
  type VoiceEnterBehavior,
} from "~/appSettings";
import { BooleanSettingRow } from "~/components/settings/BooleanSettingRow";
import {
  SettingResetButton,
  SettingsSegmentedControl,
  SettingsSelectControl,
} from "~/components/settings/SettingControls";
import { DefaultNewChatAccountRow } from "~/components/settings/accounts/DefaultNewChatAccountRow";
import { SettingsPageBlock } from "~/components/settings/SettingsPageBlock";
import { SettingsRow, SettingsSection } from "~/components/settings/SettingsPanelPrimitives";
import { MessageTrailRows } from "~/components/settings/views/AppearanceSettingsView";
import { NewThreadsSettingRow } from "~/components/settings/views/GeneralSettingsView";
import { SelectItem } from "~/components/ui/select";
import {
  DEFAULT_DIFF_RENDER_MODE,
  DIFF_RENDER_MODE_STORAGE_KEY,
  type DiffRenderMode,
  DiffRenderModeSchema,
} from "~/diffRenderMode";
import { useChatOutcomeFirstEnabled } from "~/featureFlags";
import { useLocalStorage } from "~/hooks/useLocalStorage";
import { useTranslation } from "~/i18n";

const FOLLOW_UP_BEHAVIOR_OPTIONS = [
  { value: "queue", label: "settings:queue" },
  { value: "steer", label: "chat:queuedActions_steer" },
] as const satisfies ReadonlyArray<{ value: FollowUpBehavior; label: string }>;

const SIDECHAT_EXPIRY_OPTIONS = [
  { value: "1h", label: "settings:1Hour" },
  { value: "24h", label: "settings:24Hours" },
  { value: "never", label: "settings:detail_never" },
] as const satisfies ReadonlyArray<{ value: SidechatExpiry; label: string }>;

const GITHUB_LINK_OPEN_TARGET_LABELS = {
  app: "settings:inSpaceVibe",
  browser: "settings:inAppBrowser",
  external: "settings:externalBrowser",
} as const satisfies Record<GitHubLinkOpenTarget, string>;

const CHAT_WORK_DENSITY_OPTIONS = [
  { value: "compact", label: "settings:chatWorkDensity_compact" },
  { value: "thinking", label: "settings:chatWorkDensity_thinking" },
  { value: "full", label: "settings:chatWorkDensity_full" },
] as const satisfies ReadonlyArray<{ value: ChatWorkDensity; label: string }>;

const VOICE_ENTER_BEHAVIOR_OPTIONS = [
  { value: "stop", label: "chat:stop" },
  { value: "send", label: "settings:stopAndSend" },
] as const satisfies ReadonlyArray<{ value: VoiceEnterBehavior; label: string }>;

// ── Settings UI primitives ────────────────────────────────────────────────

// Shared settings controls live in ~/components/settings/SettingControls.

export function ChatsSettingsView(
  props: AppSettingsBinding & {
    /**
     * "page" draws the Chats page's groups (`settings-pages` switch): New chats (with the
     * account and new-thread rows from General), Conversation, Voice (with the message trail
     * rows from Appearance), Code review and Safety confirmations. Notifications sits between
     * them from its own panel.
     */
    readonly layout?: "page";
  },
) {
  const { layout, ...binding } = props;
  const page = layout === "page";
  const { settings, defaults, updateSettings } = binding;
  const { t } = useTranslation();
  const chatOutcomeFirstEnabled = useChatOutcomeFirstEnabled();
  const [defaultDiffRenderMode, setDefaultDiffRenderMode] = useLocalStorage(
    DIFF_RENDER_MODE_STORAGE_KEY,
    DEFAULT_DIFF_RENDER_MODE,
    DiffRenderModeSchema,
  );
  const followUpBehaviorRow = (
    <SettingsRow
      id="setting-follow-up-behavior"
      title="settings:followUpBehavior"
      description="settings:chooseWhetherMessagesSentDuringAnActiveTurnWait2"
      resetAction={
        settings.followUpBehavior !== defaults.followUpBehavior ? (
          <SettingResetButton
            label={t("settings:followUpBehavior2")}
            onClick={() =>
              updateSettings({
                followUpBehavior: defaults.followUpBehavior,
              })
            }
          />
        ) : null
      }
      control={
        <SettingsSegmentedControl
          value={settings.followUpBehavior}
          onValueChange={(value) => updateSettings({ followUpBehavior: value })}
          ariaLabel={t("settings:followUpBehavior")}
          options={FOLLOW_UP_BEHAVIOR_OPTIONS}
        />
      }
    />
  );

  const sideChatExpiryRow = (
    <SettingsRow
      id="setting-side-chat-expiry"
      title="settings:sideChatExpiry"
      description={
        page
          ? "settings:chats_sideChatExpiryHint"
          : "settings:expireASideChatAfterItSitsIdleUnviewed"
      }
      resetAction={
        settings.sidechatExpiry !== defaults.sidechatExpiry ? (
          <SettingResetButton
            label={t("settings:sideChatExpiry2")}
            onClick={() =>
              updateSettings({
                sidechatExpiry: defaults.sidechatExpiry,
              })
            }
          />
        ) : null
      }
      control={
        <SettingsSegmentedControl
          value={settings.sidechatExpiry}
          onValueChange={(value) => updateSettings({ sidechatExpiry: value })}
          ariaLabel={t("settings:sideChatExpiry")}
          options={SIDECHAT_EXPIRY_OPTIONS}
        />
      }
    />
  );

  const threadTitleMaxWordsRow = (
    <SettingsRow
      id="setting-thread-title-max-words"
      title="settings:maxTitleWords"
      description={page ? undefined : "settings:autoGeneratedThreadTitlesUseAtMostThisMany"}
      resetAction={
        settings.threadTitleMaxWords !== defaults.threadTitleMaxWords ? (
          <SettingResetButton
            label={t("settings:maxTitleWords2")}
            onClick={() =>
              updateSettings({
                threadTitleMaxWords: defaults.threadTitleMaxWords,
              })
            }
          />
        ) : null
      }
      control={
        <SettingsSelectControl
          value={String(settings.threadTitleMaxWords)}
          onValueChange={(value) => {
            const next = THREAD_TITLE_MAX_WORDS_OPTIONS.find((option) => String(option) === value);
            if (next === undefined) return;
            updateSettings({ threadTitleMaxWords: next satisfies ThreadTitleMaxWords });
          }}
          ariaLabel={t("settings:maxTitleWords")}
          triggerClassName="w-full sm:w-32"
          valueContent={t("settings:titleWordCount", { count: settings.threadTitleMaxWords })}
        >
          {THREAD_TITLE_MAX_WORDS_OPTIONS.map((option) => (
            <SelectItem hideIndicator key={option} value={String(option)}>
              {t("settings:titleWordCount", { count: option })}
            </SelectItem>
          ))}
        </SettingsSelectControl>
      }
    />
  );

  const enterWhileDictatingRow = (
    <SettingsRow
      id="setting-enter-while-dictating"
      title="settings:enterWhileDictating"
      description={page ? undefined : "settings:chooseWhatEnterDoesWhileAVoiceNoteIs"}
      resetAction={
        settings.voiceEnterBehavior !== defaults.voiceEnterBehavior ? (
          <SettingResetButton
            label={t("settings:enterWhileDictating2")}
            onClick={() =>
              updateSettings({
                voiceEnterBehavior: defaults.voiceEnterBehavior,
              })
            }
          />
        ) : null
      }
      control={
        <SettingsSegmentedControl
          value={settings.voiceEnterBehavior}
          onValueChange={(value) => updateSettings({ voiceEnterBehavior: value })}
          ariaLabel={t("settings:enterWhileDictating")}
          options={VOICE_ENTER_BEHAVIOR_OPTIONS}
        />
      }
    />
  );

  const assistantOutputRow = (
    <BooleanSettingRow
      {...binding}
      id="setting-assistant-output"
      settingKey="enableAssistantStreaming"
      title="settings:changed_assistantOutput"
      description={
        page
          ? "settings:chats_assistantOutputHint"
          : "settings:showTokenByTokenOutputWhileAResponseIs"
      }
      resetLabel="settings:assistantOutput"
      ariaLabel="settings:streamAssistantMessages"
    />
  );

  const foldFinishedTurnsRow = (
    <BooleanSettingRow
      {...binding}
      id="setting-fold-finished-turns"
      settingKey="collapseFinishedTurns"
      title="settings:foldFinishedTurns"
      description={
        page
          ? "settings:chats_foldFinishedTurnsHint"
          : "settings:hideAFinishedTurnSToolCallsAndIntermediate2"
      }
      resetLabel="settings:foldFinishedTurns2"
      ariaLabel="settings:foldFinishedTurns"
    />
  );

  const chatWorkDensityRow = chatOutcomeFirstEnabled ? (
    <SettingsRow
      id="setting-chat-work-density"
      title="settings:chatWorkDensity"
      description={page ? "settings:chats_workDensityHint" : "settings:chatWorkDensityDescription"}
      resetAction={
        settings.chatWorkDensity !== defaults.chatWorkDensity ? (
          <SettingResetButton
            label={t("settings:chatWorkDensity")}
            onClick={() => updateSettings({ chatWorkDensity: defaults.chatWorkDensity })}
          />
        ) : null
      }
      control={
        <SettingsSegmentedControl
          value={settings.chatWorkDensity}
          onValueChange={(value) => updateSettings({ chatWorkDensity: value })}
          ariaLabel={t("settings:chatWorkDensity")}
          options={CHAT_WORK_DENSITY_OPTIONS}
        />
      }
    />
  ) : null;

  const moveSentMessagesToTopRow = (
    <BooleanSettingRow
      {...binding}
      id="setting-move-sent-messages-to-top"
      settingKey="anchorSentMessagesToTop"
      title="settings:moveSentMessagesToTop"
      description={page ? undefined : "settings:moveEachSentMessageToTheTopOfThe"}
      resetLabel="settings:moveSentMessagesToTop2"
      ariaLabel="settings:moveSentMessagesToTop"
    />
  );

  const effortSliderRow = (
    <BooleanSettingRow
      {...binding}
      id="setting-effort-slider"
      settingKey="composerEffortSlider"
      title="settings:effortSlider"
      description={
        page ? "settings:chats_effortSliderHint" : "settings:showEffortAsASliderAtTheBottomOf"
      }
      resetLabel="settings:effortSlider2"
      ariaLabel="settings:showEffortSliderInTheComposer"
    />
  );

  const composerSuggestionsRow = (
    <BooleanSettingRow
      {...binding}
      id="setting-composer-suggestions"
      settingKey="showComposerSuggestions"
      title="settings:showSuggestions"
      description={
        page
          ? "settings:chats_suggestionsHint"
          : "settings:afterAReplyFinishesShowAPredictedNextMessage"
      }
      resetLabel="settings:showSuggestions2"
      ariaLabel="settings:showPredictedNextMessagesInTheComposer"
    />
  );

  const diffLayoutRow = (
    <SettingsRow
      id="setting-diff-layout"
      title="settings:diffLayout"
      description={page ? undefined : "settings:defaultStackedOrSplitLayoutForThreadsWithoutA"}
      resetAction={
        defaultDiffRenderMode !== DEFAULT_DIFF_RENDER_MODE ? (
          <SettingResetButton
            label={t("settings:diffLayout2")}
            onClick={() => setDefaultDiffRenderMode(DEFAULT_DIFF_RENDER_MODE)}
          />
        ) : null
      }
      control={
        <SettingsSegmentedControl
          value={defaultDiffRenderMode}
          onValueChange={setDefaultDiffRenderMode}
          ariaLabel={t("settings:diffLayout")}
          options={
            [
              { value: "stacked", label: t("common:diff_stacked") },
              { value: "split", label: t("common:diff_split") },
            ] satisfies ReadonlyArray<{ value: DiffRenderMode; label: string }>
          }
        />
      }
    />
  );

  const openPullRequestsAndIssuesRow = (
    <SettingsRow
      id="setting-open-pull-requests-and-issues"
      title="settings:openPullRequestsAndIssues"
      description={page ? undefined : "settings:chooseWhereAPullRequestOrIssueLinkIn"}
      resetAction={
        settings.githubLinkOpenTarget !== defaults.githubLinkOpenTarget ? (
          <SettingResetButton
            label={t("settings:openPullRequestsAndIssues2")}
            onClick={() =>
              updateSettings({
                githubLinkOpenTarget: defaults.githubLinkOpenTarget,
              })
            }
          />
        ) : null
      }
      control={
        <SettingsSelectControl
          value={settings.githubLinkOpenTarget}
          onValueChange={(value) => {
            if (value !== "app" && value !== "browser" && value !== "external") {
              return;
            }
            updateSettings({
              githubLinkOpenTarget: value,
            });
          }}
          ariaLabel={t("settings:openPullRequestsAndIssues")}
          triggerClassName="w-full sm:w-40"
          valueContent={t(GITHUB_LINK_OPEN_TARGET_LABELS[settings.githubLinkOpenTarget])}
        >
          <SelectItem hideIndicator value="app">
            {t(GITHUB_LINK_OPEN_TARGET_LABELS.app)}
          </SelectItem>
          <SelectItem hideIndicator value="browser">
            {t(GITHUB_LINK_OPEN_TARGET_LABELS.browser)}
          </SelectItem>
          <SelectItem hideIndicator value="external">
            {t(GITHUB_LINK_OPEN_TARGET_LABELS.external)}
          </SelectItem>
        </SettingsSelectControl>
      }
    />
  );

  const pullRequestDiffColorsRow = (
    <BooleanSettingRow
      {...binding}
      id="setting-pull-request-diff-colors"
      settingKey="showPullRequestDiffColors"
      title="settings:pullRequestDiffColors"
      description={page ? undefined : "settings:showAdditionsInGreenAndDeletionsInRedIn"}
      resetLabel="settings:pullRequestDiffColors2"
      ariaLabel="settings:showPullRequestDiffColors"
    />
  );

  const includeForkUpstreamsRow = (
    <BooleanSettingRow
      {...binding}
      id="setting-include-fork-upstreams"
      settingKey="githubInboxIncludeUpstreams"
      title="settings:includeForkUpstreams"
      description={page ? undefined : "settings:alsoListPullRequestsAndIssuesFromEachProject"}
      resetLabel="settings:includeForkUpstreams2"
      ariaLabel="settings:includeForkUpstreamsInCodeReview"
    />
  );

  const diffLineWrappingRow = (
    <BooleanSettingRow
      {...binding}
      id="setting-diff-line-wrapping"
      settingKey="diffWordWrap"
      title="settings:changed_diffLineWrapping"
      description={page ? undefined : "settings:setTheDefaultWrapStateWhenTheDiffPanel2"}
      resetLabel="settings:diffLineWrapping"
      ariaLabel="settings:wrapDiffLinesByDefault"
    />
  );

  const deleteConfirmationRow = (
    <BooleanSettingRow
      {...binding}
      id="setting-delete-confirmation"
      settingKey="confirmThreadDelete"
      title="settings:changed_deleteConfirmation"
      description={page ? undefined : "settings:askBeforeDeletingAThreadAndItsChatHistory"}
      resetLabel="settings:deleteConfirmation"
      ariaLabel="settings:confirmThreadDeletion"
    />
  );

  const archiveConfirmationRow = (
    <BooleanSettingRow
      {...binding}
      id="setting-archive-confirmation"
      settingKey="confirmThreadArchive"
      title="settings:changed_archiveConfirmation"
      description={page ? undefined : "settings:askBeforeArchivingAThread"}
      resetLabel="settings:archiveConfirmation"
      ariaLabel="settings:confirmThreadArchive"
    />
  );

  const terminalCloseConfirmationRow = (
    <BooleanSettingRow
      {...binding}
      id="setting-terminal-close-confirmation"
      settingKey="confirmTerminalTabClose"
      title="settings:changed_terminalCloseConfirmation"
      description={page ? undefined : "settings:askBeforeClosingATerminalTabAndClearingIts"}
      resetLabel="settings:terminalCloseConfirmation"
      ariaLabel="settings:confirmTerminalTabClose"
    />
  );

  if (page) {
    return (
      <>
        <SettingsPageBlock page="chats" block="newChats">
          <SettingsSection
            title="settings:general_newChats"
            description="settings:chats_newChatsHint"
            divided={false}
          >
            <DefaultNewChatAccountRow
              settings={settings}
              defaults={defaults}
              updateSettings={updateSettings}
              layout="page"
            />
            <NewThreadsSettingRow {...binding} layout="page" />
            {threadTitleMaxWordsRow}
            {sideChatExpiryRow}
          </SettingsSection>
        </SettingsPageBlock>
        <SettingsPageBlock page="chats" block="conversation">
          <SettingsSection title="settings:conversation" divided={false}>
            {followUpBehaviorRow}
            {chatWorkDensityRow}
            {assistantOutputRow}
            {foldFinishedTurnsRow}
            {moveSentMessagesToTopRow}
            {composerSuggestionsRow}
            {effortSliderRow}
          </SettingsSection>
        </SettingsPageBlock>
        <SettingsPageBlock page="chats" block="voice">
          <SettingsSection title="settings:chats_voice" divided={false}>
            {enterWhileDictatingRow}
            <MessageTrailRows {...binding} />
          </SettingsSection>
        </SettingsPageBlock>
        <SettingsPageBlock page="chats" block="codeReview">
          <SettingsSection title="settings:chats_codeReview" divided={false}>
            {diffLayoutRow}
            {diffLineWrappingRow}
            {pullRequestDiffColorsRow}
            {openPullRequestsAndIssuesRow}
            {includeForkUpstreamsRow}
          </SettingsSection>
        </SettingsPageBlock>
        <SettingsPageBlock page="chats" block="confirmations">
          <SettingsSection title="settings:behavior_safetyConfirmations" divided={false}>
            {deleteConfirmationRow}
            {archiveConfirmationRow}
            {terminalCloseConfirmationRow}
          </SettingsSection>
        </SettingsPageBlock>
      </>
    );
  }

  return (
    <div className="space-y-6">
      <SettingsSection title="settings:conversation">
        {followUpBehaviorRow}
        {sideChatExpiryRow}
        {threadTitleMaxWordsRow}
        {enterWhileDictatingRow}
        {assistantOutputRow}
        {foldFinishedTurnsRow}
        {chatWorkDensityRow}
        {moveSentMessagesToTopRow}
        {effortSliderRow}
        {composerSuggestionsRow}
      </SettingsSection>

      <SettingsSection title="chat:review">
        {diffLayoutRow}
        {openPullRequestsAndIssuesRow}
        {pullRequestDiffColorsRow}
        {includeForkUpstreamsRow}
        {diffLineWrappingRow}
      </SettingsSection>

      <SettingsSection title="settings:behavior_safetyConfirmations">
        {deleteConfirmationRow}
        {archiveConfirmationRow}
        {terminalCloseConfirmationRow}
      </SettingsSection>
    </div>
  );
}
