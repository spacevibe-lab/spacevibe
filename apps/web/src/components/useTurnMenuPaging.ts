// FILE: useTurnMenuPaging.ts
// Purpose: "Show N more" paging for the diff turn list, shared by the classic toolbar and the
//          workspace Diff header. The selected turn is always kept visible.
// Layer: Diff panel UI

import type { TurnId } from "@spacevibe/contracts";
import { useState } from "react";

import type { TurnDiffSummary } from "~/types";

export const INITIAL_VISIBLE_TURN_COUNT = 5;
export const TURN_SHOW_MORE_INCREMENT = 20;

export function useTurnMenuPaging(
  orderedTurnDiffSummaries: ReadonlyArray<TurnDiffSummary>,
  selectedTurnId: TurnId | null,
) {
  const [visibleTurnCount, setVisibleTurnCount] = useState(INITIAL_VISIBLE_TURN_COUNT);

  const selectedTurnIndex = selectedTurnId
    ? orderedTurnDiffSummaries.findIndex((summary) => summary.turnId === selectedTurnId)
    : -1;
  const effectiveVisibleTurnCount = Math.max(
    visibleTurnCount,
    selectedTurnIndex >= 0 ? selectedTurnIndex + 1 : 0,
  );
  const visibleTurnSummaries = orderedTurnDiffSummaries.slice(0, effectiveVisibleTurnCount);
  const hiddenTurnCount = Math.max(
    0,
    orderedTurnDiffSummaries.length - visibleTurnSummaries.length,
  );
  const nextVisibleTurnCount = Math.min(
    orderedTurnDiffSummaries.length,
    effectiveVisibleTurnCount + TURN_SHOW_MORE_INCREMENT,
  );

  return {
    visibleTurnSummaries,
    hiddenTurnCount,
    showMore: () => setVisibleTurnCount(nextVisibleTurnCount),
  };
}
