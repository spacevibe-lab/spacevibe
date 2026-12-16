// FILE: UsageLeftMeter.tsx
// Purpose: One usage window as a plain meter and its "x% left": grey, and the warning colour
//          once a quarter or less is left. Shared by the Overview's Usage card and the
//          accounts on the Agents page.
// Layer: Settings UI
// Exports: UsageLeftMeter

import {
  providerUsageProgressTrackProps,
  type ProviderUsageDisplayRow,
} from "~/lib/providerUsageDisplay";
import { cn } from "~/lib/utils";

import { UsageProgressTrack } from "../UsageProgressTrack";

export function UsageLeftMeter({ row }: { row: ProviderUsageDisplayRow }) {
  const low = row.remainingTone !== "healthy";
  return (
    <>
      <UsageProgressTrack
        {...providerUsageProgressTrackProps(row)}
        markerPercent={null}
        className="h-1 w-16 shrink-0 bg-foreground/10"
        fillClassName={low ? "bg-warning" : "bg-muted-foreground"}
      />
      <span
        className={cn(
          "w-16 shrink-0 text-right text-ui-sm tabular-nums",
          low ? "text-warning" : "text-muted-foreground",
        )}
      >
        {row.leftText}
      </span>
    </>
  );
}
