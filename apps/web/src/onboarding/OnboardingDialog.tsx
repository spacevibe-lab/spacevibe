// FILE: OnboardingDialog.tsx
// Purpose: First-run onboarding as a full-window experience in three steps: agents →
//          import → open a project. Owns step navigation, the agent sign-in sheet, the
//          import's Undo toast, and stepping aside for Settings.
// Layer: Web UI overlay (mounted once from the root route)

import type { ProjectImportProvider, ProviderKind, ThreadId } from "@spacevibe/contracts";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type RefObject } from "react";

import { APP_BASE_NAME } from "~/branding";
import { useAnnouncementSheetSlot } from "~/components/announcementSheetSlot";
import { CHAT_SURFACE_HEADER_HEIGHT_CLASS } from "~/components/chat/chatHeaderControls";
import { ProviderGuidedSignIn } from "~/components/settings/accounts/ProviderGuidedSignIn";
import { Button } from "~/components/ui/button";
import { Dialog, DialogPopup } from "~/components/ui/dialog";
import { Spinner } from "~/components/ui/spinner";
import { toastManager } from "~/components/ui/toast";
import { isElectron } from "~/env";
import {
  DESKTOP_TOP_BAR_TRAFFIC_LIGHT_GUTTER_CLASS,
  useDesktopTopBarWindowControlsGutterClassName,
  useHasDesktopLeadingWindowControls,
} from "~/hooks/useDesktopTopBarGutter";
import { useTranslation } from "~/i18n";
import { RefreshCwIcon } from "~/lib/icons";
import { cn, isMacNavigatorPlatform } from "~/lib/utils";
import { readNativeApi } from "~/nativeApi";
import { useProjectImportDialogStore } from "~/projectImport/projectImportDialogStore";
import {
  isOnboardingSetupStep,
  nextOnboardingStep,
  previousOnboardingStep,
  resolveOnboardingImportOffer,
  resolveOnboardingSteps,
  type OnboardingStep,
} from "./logic";
import { useOnboardingDialogStore } from "./onboardingDialogStore";
import { OnboardingScreen } from "./OnboardingScreen";
import { type OnboardingImportOutcome, ImportStep } from "./steps/ImportStep";
import { ProvidersStep } from "./steps/ProvidersStep";
import { ReadyStep } from "./steps/ReadyStep";
import { undoOnboardingImport } from "./undoOnboardingImport";
import { useOnboardingImportScan } from "./useOnboardingImportScan";
import { useProviderDetection } from "./useProviderDetection";
import { useProviderSetup } from "./useProviderSetup";

const IMPORT_PROVIDERS = [
  "codex",
  "claudeAgent",
] as const satisfies readonly ProjectImportProvider[];
const UNDO_WINDOW_MS = 10_000;

function OnboardingFlow(props: {
  surfaceRef: RefObject<HTMLDivElement | null>;
  onComplete: () => void;
  projectBusy: boolean;
  onProjectBusyChange: (busy: boolean) => void;
}) {
  const providerDetection = useProviderDetection();
  const providerSetup = useProviderSetup(providerDetection);
  const openProjectImport = useProjectImportDialogStore((store) => store.openDialog);
  const markEngaged = useOnboardingDialogStore((store) => store.markEngaged);
  const pause = useOnboardingDialogStore((store) => store.pause);
  const navigate = useNavigate();
  const { t } = useTranslation();

  // Coming back from Settings resumes at the step the user left.
  const [step, setStep] = useState<OnboardingStep>(
    () => useOnboardingDialogStore.getState().pausedStep ?? "agents",
  );
  useEffect(() => {
    useOnboardingDialogStore.setState({ pausedStep: null });
  }, []);

  const { rows } = providerSetup;
  const stateOf = (provider: ProviderKind) =>
    rows.find((row) => row.descriptor.kind === provider)?.state;
  // The scan starts while detection still runs, so a quick Continue lands on the user's
  // projects. An agent that turns out missing, off or signed out drops out of it.
  const importProviders = IMPORT_PROVIDERS.filter((provider) => {
    const state = stateOf(provider);
    return state === "connected" || state === "detecting" || state === "check-failed";
  });
  const importScan = useOnboardingImportScan(importProviders);
  const importProviderConnected = IMPORT_PROVIDERS.some(
    (provider) => stateOf(provider) === "connected",
  );
  // Latched once visited: the step never pulls away from under the user.
  const [importLatched, setImportLatched] = useState(false);
  useEffect(() => {
    if (step === "import") setImportLatched(true);
  }, [step]);

  const steps = resolveOnboardingSteps({
    offerImport:
      importLatched ||
      resolveOnboardingImportOffer({
        detectionPending: providerDetection.detecting,
        importProviderConnected,
        scan: importScan.scan,
      }),
  });
  const goBack = () => setStep(previousOnboardingStep(steps, step));
  const goNext = () => setStep(nextOnboardingStep(steps, step));
  const stepIndex = Math.max(0, steps.indexOf(step));

  // Past the first step the first-run gate must not auto-close the dialog.
  useEffect(() => {
    if (isOnboardingSetupStep(step)) markEngaged();
  }, [markEngaged, step]);

  // A new project finishes the tour, once its creation has fully settled.
  const [finishAfterProject, setFinishAfterProject] = useState(false);
  const { onComplete, projectBusy } = props;
  useEffect(() => {
    if (finishAfterProject && !projectBusy) onComplete();
  }, [finishAfterProject, projectBusy, onComplete]);

  // The same isolated sign-in Settings uses; re-probe when it closes.
  const [signingInProvider, setSigningInProvider] = useState<ProviderKind | null>(null);
  const signingIn = signingInProvider
    ? rows.find((row) => row.descriptor.kind === signingInProvider)
    : undefined;

  const openSettings = () => {
    pause(step);
    void navigate({ to: "/settings", search: { section: "providers" } });
  };

  const openThread = (threadId: ThreadId) => {
    onComplete();
    void navigate({ to: "/$threadId", params: { threadId } });
  };

  const onImported = (outcome: OnboardingImportOutcome) => {
    if (outcome.projectCount === 0) return;
    const importedAt = new Date().toISOString();
    const toastId = toastManager.add({
      type: "success",
      title: t("onboarding:importedToast", { count: outcome.projectCount }),
      data: { allowCrossThreadVisibility: true, dismissAfterVisibleMs: UNDO_WINDOW_MS },
      actionProps: {
        children: t("onboarding:importUndo"),
        onClick: () => {
          toastManager.close(toastId);
          const api = readNativeApi();
          if (!api) return;
          void undoOnboardingImport({
            api,
            threadIds: outcome.importedThreadIds,
            projectIds: outcome.createdProjectIds,
            importedAt,
          }).then(
            ({ kept }) => {
              toastManager.add({
                type: "info",
                title: t("onboarding:importUndone"),
                description: kept > 0 ? t("onboarding:importUndoKept", { count: kept }) : undefined,
              });
              void importScan.rescan();
            },
            (error: unknown) => {
              toastManager.add({
                type: "error",
                title: t("onboarding:importUndoFailed"),
                description: error instanceof Error ? error.message : undefined,
              });
            },
          );
        },
      },
    });
    void importScan.rescan();
  };

  const windowControlsGutterClassName = useDesktopTopBarWindowControlsGutterClassName();
  const hasLeadingWindowControls = useHasDesktopLeadingWindowControls();

  const header = (
    <header
      className={cn(
        "drag-region relative z-20 flex shrink-0 items-center gap-3 px-4",
        CHAT_SURFACE_HEADER_HEIGHT_CLASS,
        isElectron && hasLeadingWindowControls && DESKTOP_TOP_BAR_TRAFFIC_LIGHT_GUTTER_CLASS,
        windowControlsGutterClassName,
      )}
    >
      <span
        aria-hidden
        className="size-5 shrink-0 bg-foreground [mask:url(/spacevibe-logo.svg)_center/contain_no-repeat]"
      />
      <span className="flex flex-1 justify-center">
        <span
          role="img"
          aria-label={t("onboarding:appTourStepOf", {
            current: stepIndex + 1,
            total: steps.length,
          })}
          className="flex items-center gap-2"
        >
          {steps.map((candidate, index) => (
            <span
              key={candidate}
              className={cn(
                "h-2 rounded-full transition-[width,background-color] duration-200 motion-reduce:transition-none",
                index === stepIndex
                  ? "w-5 bg-foreground"
                  : index < stepIndex
                    ? "w-2 bg-[var(--color-text-foreground-tertiary)]"
                    : "w-2 bg-border",
              )}
            />
          ))}
        </span>
      </span>
      <Button
        size="sm"
        variant="ghost"
        className="[-webkit-app-region:no-drag]"
        disabled={props.projectBusy}
        onClick={onComplete}
      >
        {t("onboarding:skipIntro")}
      </Button>
    </header>
  );

  const screen = (() => {
    switch (step) {
      case "agents": {
        // Matches the card's empty state: nothing found on this machine at all.
        const noAgents =
          !providerDetection.detecting &&
          rows.length > 0 &&
          rows.every((row) => row.state === "not-installed");
        return (
          <OnboardingScreen
            kicker={t("onboarding:agentsKicker", { app: APP_BASE_NAME })}
            title={
              providerDetection.detecting
                ? t("onboarding:agentsCheckingTitle")
                : noAgents
                  ? t(
                      isMacNavigatorPlatform()
                        ? "onboarding:agentsNoneTitleMac"
                        : "onboarding:agentsNoneTitleComputer",
                    )
                  : t(
                      isMacNavigatorPlatform()
                        ? "onboarding:agentsTitleMac"
                        : "onboarding:agentsTitleComputer",
                    )
            }
            description={
              providerDetection.detecting
                ? t("onboarding:agentsCheckingDescription")
                : noAgents
                  ? t("onboarding:agentsNoneDescription")
                  : t("onboarding:agentsDescription")
            }
            back={{
              label: t("common:app_back"),
              onClick: goBack,
              disabled: true,
              disabledReason: t("onboarding:firstStep"),
            }}
            leading={
              <Button
                variant="ghost"
                disabled={providerDetection.detecting}
                onClick={() => void providerDetection.detect()}
              >
                {providerDetection.detecting ? (
                  <Spinner className="size-3.5" aria-hidden />
                ) : (
                  <RefreshCwIcon aria-hidden />
                )}
                {providerDetection.detecting
                  ? t("onboarding:statusChecking")
                  : t("onboarding:reDetect")}
              </Button>
            }
            primary={{
              label: noAgents ? t("onboarding:skipForNow") : t("git:continue"),
              onClick: goNext,
            }}
          >
            <ProvidersStep
              detection={providerDetection}
              setup={providerSetup}
              onSignIn={setSigningInProvider}
              signingIn={signingInProvider !== null}
              onOpenSettings={openSettings}
              onEngaged={markEngaged}
            />
          </OnboardingScreen>
        );
      }
      case "import":
        return (
          <ImportStep
            scan={importScan}
            detectionPending={providerDetection.detecting}
            onBack={goBack}
            onNext={goNext}
            onChooseWhich={() => openProjectImport()}
            onImported={onImported}
            onBusyChange={props.onProjectBusyChange}
          />
        );
      case "ready":
        return (
          <ReadyStep
            rows={rows}
            detecting={providerDetection.detecting}
            onSignIn={setSigningInProvider}
            onOpenSettings={openSettings}
            onRedetect={() => void providerDetection.detect()}
            onSetUpAgents={() => setStep("agents")}
            onOpenThread={openThread}
            onProjectAdded={() => setFinishAfterProject(true)}
            onExplore={onComplete}
            onBack={goBack}
            onBusyChange={props.onProjectBusyChange}
          />
        );
    }
  })();

  return (
    <div
      ref={props.surfaceRef}
      className="relative flex min-h-0 flex-1 flex-col bg-background outline-none"
      tabIndex={-1}
    >
      {header}
      <div className="relative z-10 flex min-h-0 flex-1 flex-col">{screen}</div>
      {signingIn ? (
        <ProviderGuidedSignIn
          key={signingIn.descriptor.kind}
          account={{
            provider: signingIn.descriptor.kind,
            instanceId: signingIn.descriptor.kind,
            label: signingIn.descriptor.displayName,
          }}
          onClosed={() => {
            setSigningInProvider(null);
            void providerDetection.detect({ silent: true });
          }}
        />
      ) : null}
    </div>
  );
}

/** Brings the tour back when the user leaves the Settings page it stepped aside for. */
function useResumeAfterSettings() {
  const paused = useOnboardingDialogStore((store) => store.pausedStep !== null);
  const isOpen = useOnboardingDialogStore((store) => store.isOpen);
  const resume = useOnboardingDialogStore((store) => store.resume);
  const pathname = useLocation({ select: (location) => location.pathname });
  const onSettings = pathname.startsWith("/settings");
  useEffect(() => {
    if (paused && !isOpen && !onSettings) resume();
  }, [isOpen, onSettings, paused, resume]);
}

export function OnboardingDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onComplete: () => void;
}) {
  useResumeAfterSettings();
  // The first-run gate already decides eligibility. Replays remain available after
  // a startup handoff, but still share the slot with any surface currently showing.
  const { open } = useAnnouncementSheetSlot(props.open, true, false);
  // Project creation cannot be aborted: closing the tour mid-create would report a skip
  // while a project still appears afterwards, so dismissal waits for it to settle.
  const [projectBusy, setProjectBusy] = useState(false);
  // Focus the surface, not the first control ("Skip intro"), so Enter means "continue".
  const surfaceRef = useRef<HTMLDivElement>(null);
  const handleOpenChange = (open: boolean) => {
    if (!open && projectBusy) return;
    props.onOpenChange(open);
  };
  const complete = () => {
    if (projectBusy) return;
    props.onComplete();
  };
  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogPopup
        fullScreen
        showCloseButton={false}
        initialFocus={surfaceRef}
        className="overflow-hidden bg-background"
      >
        {/* Remount per open so a replay from Settings starts at the first step. */}
        {open ? (
          <OnboardingFlow
            surfaceRef={surfaceRef}
            onComplete={complete}
            projectBusy={projectBusy}
            onProjectBusyChange={setProjectBusy}
          />
        ) : null}
      </DialogPopup>
    </Dialog>
  );
}
