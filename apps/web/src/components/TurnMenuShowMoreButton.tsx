// FILE: TurnMenuShowMoreButton.tsx
// Purpose: The "Show N more" row at the end of the diff turn list, shared by the classic toolbar
//          and the workspace Diff header (pairs with useTurnMenuPaging).
// Layer: Diff panel UI

import { useTranslation } from "~/i18n";
import { cn } from "~/lib/utils";
import { ELEVATED_HOVER_SURFACE_RAISED_TEXT_CLASS_NAME } from "~/surfaceStyles";
import { TURN_SHOW_MORE_INCREMENT } from "./useTurnMenuPaging";

export function TurnMenuShowMoreButton(props: { hiddenTurnCount: number; onShowMore: () => void }) {
  const { t } = useTranslation();

  if (props.hiddenTurnCount <= 0) {
    return null;
  }
  return (
    <button
      type="button"
      className={cn(
        "mx-1 mt-1 flex h-8 w-[calc(100%-0.5rem)] cursor-pointer items-center justify-center rounded-md px-2 text-ui-sm",
        "text-muted-foreground",
        ELEVATED_HOVER_SURFACE_RAISED_TEXT_CLASS_NAME,
      )}
      onClick={props.onShowMore}
    >
      {t("chat:show")} {Math.min(TURN_SHOW_MORE_INCREMENT, props.hiddenTurnCount)}{" "}
      {t("common:more2")}
    </button>
  );
}
