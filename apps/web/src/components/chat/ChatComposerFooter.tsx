import { useTranslation } from "~/i18n";
import { ProviderInteractionMode } from "@spacevibe/contracts";
import { type ReactNode, useEffect, useRef } from "react";
import {
  BugIcon,
  ChevronDownIcon,
  ComposerSendArrowIcon,
  LayoutSidebarIcon,
  ListTodoIcon,
  PlayIcon,
} from "~/lib/icons";
import { cn } from "~/lib/utils";
import type { derivePendingUserInputProgress } from "../../pendingUserInput";
import type { SessionPhase } from "../../types";
import { Button } from "../ui/button";
import { Menu, MenuItem, MenuTrigger } from "../ui/menu";
import { ComposerPickerMenuPopup } from "./ComposerPickerMenuPopup";
import { ComposerVoiceButton } from "./ComposerVoiceButton";
import { ComposerVoiceRecorderBar } from "./ComposerVoiceRecorderBar";
import { COMPOSER_TILE_LABEL_CLASS_NAME, COMPOSER_TILE_SEND_CLASS_NAME } from "./composerTiles";
interface ChatComposerFooterProps {
  /** The `+` extras trigger. */
  leadingControls: ReactNode;
  /** Model button (and the account picker before it), right after `+`. */
  composerPickerControls: ReactNode;
  /** Permission button, after the model button. */
  permissionControls: ReactNode;
  contextMeter: ReactNode;
  interactionMode: ProviderInteractionMode;
  resetInteractionMode: () => void;
  sidebarAction: { title: string; label: string; onClick: () => void } | null;
  voice: {
    enabled: boolean;
    recording: boolean;
    starting: boolean;
    waitingForAudio: boolean;
    transcribing: boolean;
    durationLabel: string;
    waveformLevels: readonly number[];
    onCancel: () => void;
    onSubmit: () => void;
    onToggle: () => void;
  };
  pendingInput: {
    progress: NonNullable<ReturnType<typeof derivePendingUserInputProgress>>;
    responding: boolean;
    answersComplete: boolean;
  } | null;
  submission: {
    phase: SessionPhase;
    /** An idle quarantined runtime can still need an explicit Stop before recovery. */
    recoveryStopAvailable?: boolean;
    /** An armed host-owned wait can be cancelled without a running provider turn. */
    usageLimitStopAvailable?: boolean;
    busy: boolean;
    connecting: boolean;
    expired: boolean;
    hasPendingCacheReview?: boolean;
    preparingImages: boolean;
    preparingWorktree: boolean;
    hasContent: boolean;
    hasPendingUserInputs: boolean;
    showPlanFollowUp: boolean;
    hasPrompt: boolean;
    onInterrupt: () => void;
    onImplementInNewThread: () => void;
    /** Set while the latest turn was interrupted: an empty composer's send button
     *  becomes Resume (filled play) and continues that task. */
    onResume?: (() => void) | undefined;
  };
}

// Resume takes Stop's place, so it ignores clicks this long after Stop leaves:
// a repeated Stop click must not resume the task it just stopped.
const STOP_LANDED_RESUME_GUARD_MS = 500;

/** Busy glyph inside the round send button. */
function SendButtonSpinner() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 14 14"
      fill="none"
      className="animate-spin"
      aria-hidden="true"
    >
      <circle
        cx="7"
        cy="7"
        r="5.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeDasharray="20 12"
      />
    </svg>
  );
}

export function ChatComposerFooter({
  leadingControls,
  composerPickerControls,
  permissionControls,
  contextMeter,
  interactionMode,
  resetInteractionMode,
  sidebarAction,
  voice,
  pendingInput,
  submission,
}: ChatComposerFooterProps) {
  const { t } = useTranslation();
  const sendSizeClassName = COMPOSER_TILE_SEND_CLASS_NAME;
  const voiceActive = voice.recording || voice.transcribing;
  const showStop =
    submission.phase === "running" ||
    submission.connecting ||
    submission.recoveryStopAvailable === true ||
    submission.usageLimitStopAvailable === true;
  const showResume = submission.onResume !== undefined && !submission.hasContent;
  const stopLeftAtRef = useRef<number | null>(null);
  const previousShowStopRef = useRef(showStop);
  useEffect(() => {
    if (previousShowStopRef.current && !showStop) stopLeftAtRef.current = performance.now();
    previousShowStopRef.current = showStop;
  }, [showStop]);
  const onResumeClick = () => {
    const stopLeftAt = stopLeftAtRef.current;
    if (stopLeftAt !== null && performance.now() - stopLeftAt < STOP_LANDED_RESUME_GUARD_MS) {
      return;
    }
    submission.onResume?.();
  };
  return (
    <div
      data-chat-composer-footer="true"
      className="@container flex items-center justify-between gap-1 px-3 pb-3"
    >
      <div
        data-chat-composer-leading="true"
        className={cn(
          "flex items-center",
          voiceActive
            ? "min-w-0 shrink-0 gap-1"
            : // The model name ellipsizes inside this cluster, so it clips instead of growing.
              // Tiles get 2px inside the clip so their keyboard focus ring is not cut off.
              "-m-0.5 min-w-0 flex-1 gap-1 overflow-hidden p-0.5",
        )}
      >
        {leadingControls}

        {!voice.recording && !voice.transcribing ? (
          <>
            {interactionMode !== "default" ? (
              <Button
                variant="tile"
                className={cn(COMPOSER_TILE_LABEL_CLASS_NAME, "shrink-0")}
                size="sm"
                type="button"
                data-composer-mode-tile={interactionMode}
                onClick={resetInteractionMode}
                title={t("chat:modeClickToReturnToNormalBuildMode", {
                  value0: interactionMode === "plan" ? t("workspace:plan_badge") : t("chat:debug"),
                })}
              >
                {interactionMode === "plan" ? (
                  <ListTodoIcon className="size-3.5" />
                ) : (
                  <BugIcon className="size-3.5" />
                )}
                <span className="sr-only @min-[400px]:not-sr-only">
                  {interactionMode === "plan" ? t("workspace:plan_badge") : t("chat:debug")}
                </span>
              </Button>
            ) : null}
            {composerPickerControls}
            {permissionControls}
            {contextMeter}
            {sidebarAction ? (
              <Button
                variant="tile"
                className={cn(
                  "shrink-0 whitespace-nowrap",
                  COMPOSER_TILE_LABEL_CLASS_NAME,
                  "min-w-7 justify-center",
                )}
                size="sm"
                type="button"
                onClick={sidebarAction.onClick}
                title={sidebarAction.title}
                aria-label={sidebarAction.title}
              >
                <LayoutSidebarIcon className="size-3.5" />
                <span className="sr-only @min-[480px]:not-sr-only">{sidebarAction.label}</span>
              </Button>
            ) : null}
          </>
        ) : null}
      </div>

      <div
        data-chat-composer-actions="right"
        className={cn("flex items-center gap-1", voiceActive ? "min-w-0 flex-1" : "min-w-0 shrink")}
      >
        {voice.enabled && (voice.recording || voice.transcribing) ? (
          <ComposerVoiceRecorderBar
            disabled={submission.connecting || submission.busy || submission.expired}
            isRecording={voice.recording}
            isWaitingForAudio={voice.waitingForAudio}
            isTranscribing={voice.transcribing}
            durationLabel={voice.durationLabel}
            waveformLevels={voice.waveformLevels}
            onDiscard={voice.onCancel}
            onStop={() => {
              void voice.onSubmit();
            }}
          />
        ) : null}
        {pendingInput?.progress ? (
          <Button
            type="submit"
            size="sm"
            variant="tile-send"
            className="h-8 rounded-md px-3 sm:h-8"
            disabled={
              pendingInput.responding ||
              (pendingInput.progress.isLastQuestion
                ? !pendingInput.answersComplete
                : !pendingInput.progress.canAdvance)
            }
          >
            {pendingInput.responding
              ? t("chat:submitting2")
              : pendingInput.progress.isLastQuestion
                ? t("chat:submitAnswers")
                : t("chat:composerPendingUserInputPanel_nextQuestion")}
          </Button>
        ) : showStop ? (
          <>
            {/* Dictating a follow-up is allowed mid-turn: the transcript lands in the
                composer and sending it follows the queue/steer behavior. */}
            {voice.enabled &&
            !submission.connecting &&
            !voice.recording &&
            !voice.transcribing &&
            !submission.hasPendingUserInputs ? (
              <ComposerVoiceButton
                appearance="circle"
                disabled={submission.busy || submission.expired}
                isRecording={false}
                isStarting={voice.starting}
                isTranscribing={false}
                durationLabel={voice.durationLabel}
                onClick={voice.onToggle}
              />
            ) : null}
            {/* While dictating, the recorder bar owns this slot (as it does for the
                send button); two identical stop squares side by side would be
                ambiguous. Stop generation returns once the voice note is done. */}
            {!voice.recording && !voice.transcribing ? (
              <Button
                type="button"
                variant="tile-send"
                size="icon-xs"
                className={sendSizeClassName}
                onClick={submission.onInterrupt}
                aria-label={
                  submission.usageLimitStopAvailable
                    ? t("chat:cancelUsageLimitResume")
                    : t("chat:stopGeneration_ariaLabel")
                }
                title={
                  submission.usageLimitStopAvailable
                    ? t("chat:cancelUsageLimitResume")
                    : submission.recoveryStopAvailable
                      ? t("chat:stopRuntimeBeforeUnblock")
                      : t("chat:stopGeneration_title")
                }
              >
                <span aria-hidden="true" className="block size-2 rounded-[1px] bg-current" />
              </Button>
            ) : null}
          </>
        ) : !submission.hasPendingUserInputs && !voice.recording && !voice.transcribing ? (
          submission.showPlanFollowUp ? (
            submission.hasPrompt ? (
              <Button
                type="submit"
                size="sm"
                variant="tile-send"
                className="h-8 rounded-md px-3 sm:h-8"
                disabled={
                  submission.busy ||
                  submission.connecting ||
                  submission.expired ||
                  submission.hasPendingCacheReview
                }
              >
                {submission.connecting || submission.busy
                  ? t("chat:composer_sending")
                  : t("chat:composer_refine")}
              </Button>
            ) : (
              <div className="flex items-center">
                <Button
                  type="submit"
                  size="sm"
                  variant="tile-send"
                  className="h-8 rounded-l-md rounded-r-none px-3 sm:h-8"
                  disabled={
                    submission.busy ||
                    submission.connecting ||
                    submission.expired ||
                    submission.hasPendingCacheReview
                  }
                >
                  {submission.connecting || submission.busy
                    ? t("chat:composer_sending")
                    : t("chat:composer_implement")}
                </Button>
                <Menu>
                  <MenuTrigger
                    render={
                      <Button
                        size="sm"
                        variant="tile-send"
                        className="h-8 rounded-l-none rounded-r-md border-l-white/12 px-2 sm:h-8"
                        aria-label={t("chat:composer_implementationActions")}
                        disabled={
                          submission.busy ||
                          submission.connecting ||
                          submission.expired ||
                          submission.hasPendingCacheReview
                        }
                      />
                    }
                  >
                    <ChevronDownIcon className="size-3.5" />
                  </MenuTrigger>
                  <ComposerPickerMenuPopup align="end" side="top">
                    <MenuItem
                      disabled={
                        submission.busy ||
                        submission.connecting ||
                        submission.expired ||
                        submission.hasPendingCacheReview
                      }
                      onClick={() => void submission.onImplementInNewThread()}
                    >
                      {t("chat:composer_implementNewThread")}
                    </MenuItem>
                  </ComposerPickerMenuPopup>
                </Menu>
              </div>
            )
          ) : (
            <>
              {voice.enabled ? (
                <ComposerVoiceButton
                  appearance="circle"
                  disabled={submission.connecting || submission.busy || submission.expired}
                  isRecording={voice.recording}
                  isStarting={voice.starting}
                  isTranscribing={voice.transcribing}
                  durationLabel={voice.durationLabel}
                  onClick={voice.onToggle}
                />
              ) : null}
              <Button
                type={showResume ? "button" : "submit"}
                variant="tile-send"
                size="icon-xs"
                className={sendSizeClassName}
                disabled={
                  submission.busy ||
                  submission.connecting ||
                  submission.expired ||
                  submission.hasPendingCacheReview ||
                  voice.transcribing ||
                  submission.preparingImages ||
                  (!submission.hasContent && !showResume)
                }
                {...(showResume ? { onClick: onResumeClick } : {})}
                aria-label={
                  submission.connecting
                    ? t("chat:composer_connecting")
                    : voice.transcribing
                      ? t("chat:composer_transcribingVoice")
                      : submission.preparingImages
                        ? t("chat:optimizingImage")
                        : submission.preparingWorktree
                          ? t("workspace:composer_preparingWorktree")
                          : submission.busy
                            ? t("chat:sending")
                            : showResume
                              ? t("chat:composer_resumeTask")
                              : t("chat:composer_sendMessage")
                }
                title={
                  submission.hasPendingCacheReview
                    ? t("chat:chooseHowToResumeTheHeldMessageAbove")
                    : showResume
                      ? t("chat:composer_resumeTask")
                      : undefined
                }
              >
                {submission.connecting || submission.busy || submission.preparingImages ? (
                  <SendButtonSpinner />
                ) : showResume ? (
                  <PlayIcon aria-hidden="true" className="size-3.5 shrink-0" />
                ) : (
                  <ComposerSendArrowIcon
                    aria-hidden="true"
                    className="size-5 shrink-0 translate-y-px"
                  />
                )}
              </Button>
            </>
          )
        ) : null}
      </div>
    </div>
  );
}
