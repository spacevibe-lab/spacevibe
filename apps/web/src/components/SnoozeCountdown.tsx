// FILE: SnoozeCountdown.tsx
// Purpose: Live "Returns <time> · 28 min left" label for a snoozed chat.
// Layer: Shared UI component
// Exports: SnoozeCountdown

import { useNowMs } from "../hooks/useNowMs";
import { formatSnoozeRemainingTime } from "../lib/relativeTime";
import { formatSnoozeDeadline } from "../lib/threadSnooze";
import { useTranslation } from "~/i18n";

/**
 * Ticks on its own so the surrounding row or notice does not re-render every interval.
 * `remaining` shows only the time left ("4 hr"), with the full line as its tooltip, for a
 * row that has little room (the redesign's Snoozed view, line 2).
 */
export function SnoozeCountdown({
  snoozedUntil,
  variant,
}: {
  snoozedUntil: string;
  variant?: "full" | "remaining";
}) {
  const { t, formatLocale } = useTranslation();

  const nowMs = useNowMs(true, 15_000);
  const remaining = formatSnoozeRemainingTime(snoozedUntil, nowMs, formatLocale);
  const full = `${t("common:returns")} ${formatSnoozeDeadline(snoozedUntil, formatLocale)} · ${remaining}`;
  if (variant === "remaining") return <span title={full}>{remaining}</span>;
  return <>{full}</>;
}
