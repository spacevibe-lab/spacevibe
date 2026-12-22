import { canvasDockHostId } from "~/rightDockStore.logic";
// FILE: taskCompletion.tsx
// Purpose: Bridges thread completion and attention-needed events to in-app toasts and OS notifications.
// Layer: Notification runtime
// Exports: TaskCompletionNotifications and browser permission helpers

import { ThreadId, type AttentionDelivery, type AttentionEventKind } from "@spacevibe/contracts";
import { useNavigate, useParams } from "@tanstack/react-router";
import { useMemo, useEffect, useRef, useState } from "react";
import { toastManager } from "../components/ui/toast";
import { resolveVisibleToastThreadIds } from "../components/ui/toastRouteVisibility";
import { useAppSettings } from "../appSettings";
import { isElectron } from "../env";
import { useDiffRouteSearch } from "../hooks/useDiffRouteSearch";
import { selectSplitView, useSplitViewStore } from "../splitViewStore";
import { selectRightDockState, useRightDockStore } from "../rightDockStore";
import { useStore } from "../store";
import {
  collectSnoozedThreadIds,
  createNotificationThreadsSelector,
  createSidebarThreadSummariesSelector,
} from "../storeSelectors";
import { useTerminalStateStore } from "../terminalStateStore";
import type { Thread } from "../types";
import { useHiddenHubThreadIds } from "../hooks/useActivityThreads";
import {
  buildTerminalAttentionCopy,
  buildTerminalCompletionCopy,
  buildInputNeededCopy,
  buildTaskCompletionCopy,
  collectCompletedThreadCandidates,
  completedThreadNotificationKey,
  collectCompletedTerminalCandidates,
  collectInputNeededThreadCandidates,
  collectTerminalAttentionCandidates,
  collectSnoozeReminderCandidates,
  isNotificationRuntimeFreshTimestamp,
} from "./taskCompletion.logic";
import { decideAttentionDelivery, type AttentionContext } from "./attentionPolicy.logic";
import { recordAttentionDeliveries } from "./attentionLog";
import { terminalAlertEventKey } from "./terminalAlertKeys";
import { claimSnoozeReminder } from "./snoozeReminderReceipts";
import { t } from "~/i18n";

export type BrowserNotificationPermissionState =
  | NotificationPermission
  | "unsupported"
  | "insecure";

function isBrowserNotificationSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

// Browsers require secure contexts and a user gesture before asking for permission.
export function readBrowserNotificationPermissionState(): BrowserNotificationPermissionState {
  if (typeof window === "undefined") {
    return "unsupported";
  }
  if (!isBrowserNotificationSupported()) {
    return "unsupported";
  }
  if (!window.isSecureContext) {
    return "insecure";
  }
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotificationPermissionState> {
  const current = readBrowserNotificationPermissionState();
  if (current === "unsupported" || current === "insecure" || current === "denied") {
    return current;
  }
  if (current === "granted") {
    return current;
  }
  return Notification.requestPermission();
}

function isWindowForeground(): boolean {
  if (typeof document === "undefined") {
    return true;
  }
  return document.visibilityState === "visible" && document.hasFocus();
}

interface ThreadNotificationCopy {
  title: string;
  body: string;
}

// Notification opens are generic thread activations, so they clear splitViewId
// instead of resurrecting a hidden split pairing.
function focusThread(threadId: Thread["id"], navigate: ReturnType<typeof useNavigate>): void {
  void navigate({
    to: "/$threadId",
    params: { threadId },
    search: (previous) => ({ ...previous, splitViewId: undefined }),
  });
}

async function showSystemThreadNotification(
  copy: ThreadNotificationCopy,
  threadId: Thread["id"],
  navigate: ReturnType<typeof useNavigate>,
): Promise<boolean> {
  const { body, title } = copy;

  if (window.desktopBridge) {
    const supported = await window.desktopBridge.notifications.isSupported();
    if (!supported) {
      return false;
    }
    return window.desktopBridge.notifications.show({
      title,
      body,
      silent: false,
      suppressWhenForeground: true,
      threadId,
    });
  }

  if (readBrowserNotificationPermissionState() !== "granted") {
    return false;
  }

  const notification = new Notification(title, {
    body,
    tag: `thread-notification:${threadId}`,
  });
  notification.addEventListener("click", () => {
    window.focus();
    focusThread(threadId, navigate);
  });
  return true;
}

function showThreadToast(
  copy: ThreadNotificationCopy,
  threadId: Thread["id"],
  tone: "success" | "warning",
  navigate: ReturnType<typeof useNavigate>,
): void {
  const { body, title } = copy;
  toastManager.add({
    type: tone,
    title,
    description: body,
    data: {
      allowCrossThreadVisibility: true,
      compactContextual: true,
      threadId,
      dismissAfterVisibleMs: 8000,
    },
    actionProps: {
      "aria-label": t("common:open", { title }),
      children: t("onboarding:notification_open"),
      onClick: () => focusThread(threadId, navigate),
    },
  });
}

interface PendingAlert {
  kind: AttentionEventKind;
  /** The same on every client that raises this alert, so the log counts it once. */
  eventKey: string;
  threadId: Thread["id"];
  copy: ThreadNotificationCopy;
}

// Every alert goes through the attention policy, in order, and lands in the attention log
// once its system notification settles (the app can still suppress one).
function deliverAlerts(
  alerts: readonly PendingAlert[],
  context: AttentionContext,
  projectIdByThreadId: ReadonlyMap<Thread["id"], Thread["projectId"]>,
  navigate: ReturnType<typeof useNavigate>,
): void {
  const deliveries = alerts.map(async (alert): Promise<AttentionDelivery> => {
    const deliveredAt = new Date().toISOString();
    const decision = decideAttentionDelivery(alert, context);
    if (decision.toast) {
      showThreadToast(alert.copy, alert.threadId, decision.toast, navigate);
    }
    const system = decision.system
      ? await showSystemThreadNotification(alert.copy, alert.threadId, navigate).catch(() => false)
      : false;
    return {
      kind: alert.kind,
      eventKey: alert.eventKey,
      deliveredAt,
      projectId: projectIdByThreadId.get(alert.threadId) ?? null,
      toast: decision.toast !== null,
      system,
      windowForeground: context.windowForeground,
    };
  });
  // One alert that throws must not drop the records of the others.
  void Promise.allSettled(deliveries).then((results) =>
    recordAttentionDeliveries(
      results.flatMap((result) => (result.status === "fulfilled" ? [result.value] : [])),
    ),
  );
}

export function TaskCompletionNotifications() {
  const { settings } = useAppSettings();
  const navigate = useNavigate();
  const canvasWorkId = useParams({ strict: false, select: (params) => params.workId ?? null });
  const activeThreadId = useParams({
    strict: false,
    select: (params) =>
      typeof params.threadId === "string" ? ThreadId.makeUnsafe(params.threadId) : null,
  });
  const routeSearch = useDiffRouteSearch();
  const splitView = useSplitViewStore(
    useMemo(() => selectSplitView(routeSearch.splitViewId ?? null), [routeSearch.splitViewId]),
  );
  const rightDockState = useRightDockStore(
    useMemo(
      () => selectRightDockState(canvasWorkId ? canvasDockHostId(canvasWorkId) : activeThreadId),
      [activeThreadId, canvasWorkId],
    ),
  );
  const [notificationThreadsSelector] = useState(() => createNotificationThreadsSelector());
  const threads = useStore(notificationThreadsSelector);
  const [sidebarSummariesSelector] = useState(() => createSidebarThreadSummariesSelector());
  const sidebarSummaries = useStore(sidebarSummariesSelector);
  // Snoozed threads stay quiet, and so do a hidden Hub's threads (D48): they have no row to
  // open, so a toast for one would lead nowhere.
  const hiddenHubThreadIds = useHiddenHubThreadIds();
  const silencedThreadIds = useMemo(() => {
    const snoozed = collectSnoozedThreadIds(sidebarSummaries);
    return hiddenHubThreadIds.size === 0 ? snoozed : new Set([...snoozed, ...hiddenHubThreadIds]);
  }, [hiddenHubThreadIds, sidebarSummaries]);
  const projectIdByThreadId = useMemo(
    () => new Map(sidebarSummaries.map((summary) => [summary.id, summary.projectId] as const)),
    [sidebarSummaries],
  );
  const threadsHydrated = useStore((store) => store.threadsHydrated);
  const terminalStateByThreadId = useTerminalStateStore((store) => store.terminalStateByThreadId);
  const visibleThreadIds = resolveVisibleToastThreadIds({
    activeThreadId,
    splitView,
    rightDockRendered: routeSearch.view !== "editor",
    rightDockState,
  });
  const previousThreadsRef = useRef<readonly Thread[]>([]);
  const previousTerminalStateRef = useRef(terminalStateByThreadId);
  // Lazy state init: evaluated once, keeping the impure Date.now() call out
  // of re-renders (useRef(Date.now()) re-evaluates its argument every render).
  const [runtimeStartedAtMs] = useState(() => Date.now());
  const readyRef = useRef(false);
  const notifiedCompletionKeysRef = useRef(new Set<string>());
  const notifiedSnoozeKeysRef = useRef(new Set<string>());

  useEffect(() => {
    const onMenuAction = window.desktopBridge?.onMenuAction;
    if (typeof onMenuAction !== "function") {
      return;
    }

    const unsubscribe = onMenuAction((action) => {
      const prefix = "notification-open-thread:";
      if (!action.startsWith(prefix)) {
        return;
      }
      const threadId = action.slice(prefix.length).trim();
      if (threadId.length === 0) {
        return;
      }
      focusThread(threadId as Thread["id"], navigate);
    });

    return () => {
      unsubscribe?.();
    };
  }, [navigate]);

  useEffect(() => {
    if (!threadsHydrated) return;
    // Parent ToastProvider subscribes in its passive effect, after this child.
    // Deliver after those effects so hydration cannot consume a lost toast.
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      let storage: Storage | undefined;
      try {
        storage = window.localStorage;
      } catch {
        // In-memory receipts keep this runtime usable with storage blocked.
      }
      const reminders: PendingAlert[] = [];
      for (const reminder of collectSnoozeReminderCandidates(sidebarSummaries)) {
        const key = `${reminder.threadId}:${reminder.reminderAt}`;
        if (notifiedSnoozeKeysRef.current.has(key)) continue;
        notifiedSnoozeKeysRef.current.add(key);
        if (!claimSnoozeReminder(reminder.threadId, reminder.reminderAt, storage)) continue;
        reminders.push({
          kind: "snooze-reminder",
          eventKey: key,
          threadId: reminder.threadId,
          copy: {
            title: reminder.title.trim() || t("workspace:searchPalette_untitledThread"),
            body: t("common:readyToPickThisThreadBackUp"),
          },
        });
      }
      if (reminders.length === 0) return;
      deliverAlerts(
        reminders,
        {
          toastsEnabled: settings.enableTaskCompletionToasts,
          systemNotificationsEnabled: settings.enableSystemTaskCompletionNotifications,
          windowForeground: isWindowForeground(),
          // Reminders toast over any thread, so visibility does not matter here.
          visibleThreadIds: new Set(),
        },
        projectIdByThreadId,
        navigate,
      );
    });
    return () => {
      cancelled = true;
    };
  }, [
    navigate,
    projectIdByThreadId,
    settings.enableSystemTaskCompletionNotifications,
    settings.enableTaskCompletionToasts,
    sidebarSummaries,
    threadsHydrated,
  ]);

  useEffect(() => {
    if (!threadsHydrated) {
      return;
    }

    if (!readyRef.current) {
      previousThreadsRef.current = threads;
      previousTerminalStateRef.current = terminalStateByThreadId;
      readyRef.current = true;
      return;
    }

    const completions = collectCompletedThreadCandidates(previousThreadsRef.current, threads, {
      waitForSubagents: settings.notifyAfterSubagentsFinish,
    }).filter(
      (candidate) =>
        isNotificationRuntimeFreshTimestamp(candidate.completedAt, runtimeStartedAtMs) &&
        !silencedThreadIds.has(candidate.threadId) &&
        !notifiedCompletionKeysRef.current.has(completedThreadNotificationKey(candidate)),
    );
    const terminalCompletions = collectCompletedTerminalCandidates(
      previousTerminalStateRef.current,
      terminalStateByThreadId,
    ).filter((candidate) => !silencedThreadIds.has(candidate.threadId));
    const inputNeededCandidates = collectInputNeededThreadCandidates(
      previousThreadsRef.current,
      threads,
    ).filter(
      (candidate) =>
        isNotificationRuntimeFreshTimestamp(candidate.createdAt, runtimeStartedAtMs) &&
        !silencedThreadIds.has(candidate.threadId),
    );
    const terminalAttentionCandidates = collectTerminalAttentionCandidates(
      previousTerminalStateRef.current,
      terminalStateByThreadId,
    ).filter((candidate) => !silencedThreadIds.has(candidate.threadId));
    previousThreadsRef.current = threads;
    previousTerminalStateRef.current = terminalStateByThreadId;

    if (
      completions.length === 0 &&
      inputNeededCandidates.length === 0 &&
      terminalCompletions.length === 0 &&
      terminalAttentionCandidates.length === 0
    ) {
      return;
    }

    for (const completion of completions) {
      notifiedCompletionKeysRef.current.add(completedThreadNotificationKey(completion));
    }
    const alerts: PendingAlert[] = [
      ...completions.map((completion) => ({
        kind: "thread-completed" as const,
        eventKey: completedThreadNotificationKey(completion),
        threadId: completion.threadId,
        copy: buildTaskCompletionCopy(completion),
      })),
      ...inputNeededCandidates.map((candidate) => ({
        kind: "thread-input-needed" as const,
        eventKey: `${candidate.threadId}:${candidate.requestId}`,
        threadId: candidate.threadId,
        copy: buildInputNeededCopy(candidate),
      })),
      ...terminalCompletions.map((completion) => ({
        kind: "terminal-completed" as const,
        eventKey: terminalAlertEventKey(completion, "review"),
        threadId: completion.threadId,
        copy: buildTerminalCompletionCopy(completion),
      })),
      ...terminalAttentionCandidates.map((candidate) => ({
        kind: "terminal-attention" as const,
        eventKey: terminalAlertEventKey(candidate, "attention"),
        threadId: candidate.threadId,
        copy: buildTerminalAttentionCopy(candidate),
      })),
    ];
    deliverAlerts(
      alerts,
      {
        toastsEnabled: settings.enableTaskCompletionToasts,
        systemNotificationsEnabled: settings.enableSystemTaskCompletionNotifications,
        windowForeground: isWindowForeground(),
        visibleThreadIds,
      },
      projectIdByThreadId,
      navigate,
    );
  }, [
    navigate,
    projectIdByThreadId,
    settings.enableSystemTaskCompletionNotifications,
    settings.enableTaskCompletionToasts,
    settings.notifyAfterSubagentsFinish,
    runtimeStartedAtMs,
    terminalStateByThreadId,
    silencedThreadIds,
    threads,
    threadsHydrated,
    visibleThreadIds,
  ]);

  return null;
}

export function buildNotificationSettingsSupportText(
  permissionState: BrowserNotificationPermissionState,
): string {
  if (isElectron) {
    return t("common:desktopAppNotificationsUseYourOperatingSystemNotificationCenter");
  }
  switch (permissionState) {
    case "granted":
      return t("common:browserNotificationsAreEnabledForThisApp");
    case "denied":
      return t("common:browserNotificationsAreBlockedReEnableThemInYour");
    case "insecure":
      return t("common:browserNotificationsNeedASecureContextLocalhostWorksPlain");
    case "unsupported":
      return t("common:thisBrowserDoesNotSupportDesktopNotifications");
    case "default":
      return t("common:allowBrowserNotificationsToGetAlertsWhenChatsOr");
  }
}
