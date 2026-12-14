// FILE: AppNavigationButtons.tsx
// Purpose: Renders Electron-only browser-style route back/forward controls. Dev web builds
//          show them too while the workspace top bar switch is on, so the redesign can be
//          reviewed on localhost; Stable and Beta web builds never do.
// Layer: Shared web shell chrome
// Depends on: appNavigation history helpers, header Button/Tooltip primitives

import { ArrowLeftIcon, ArrowRightIcon } from "~/lib/icons";
import { goBackInAppHistory, goForwardInAppHistory, useAppNavigationState } from "~/appNavigation";
import { useWorkspaceTopBarEnabled } from "~/featureFlags";
import { isDesktopPresentation } from "~/lib/hosts/workspacePresentation";
import { cn, isMacNavigatorPlatform } from "~/lib/utils";
import { Button } from "./ui/button";
import { Tooltip, TooltipPopup, TooltipTrigger } from "./ui/tooltip";
import { useTranslation } from "~/i18n";

export function AppNavigationButtons({ className }: { className?: string }) {
  const { t } = useTranslation();

  const { canGoBack, canGoForward } = useAppNavigationState();
  // Off outside dev builds whatever the stored flag says (isWorkspaceTopBarEnabled).
  const workspaceTopBar = useWorkspaceTopBarEnabled();
  const isMac = isMacNavigatorPlatform();
  const backShortcutLabel = isMac ? "⌘[" : t("common:altLeft");
  const forwardShortcutLabel = isMac ? "⌘]" : t("common:altRight");

  if (!isDesktopPresentation && !workspaceTopBar) {
    return null;
  }

  return (
    <div
      className={cn(
        "-ms-1 flex shrink-0 items-center gap-0.5 [-webkit-app-region:no-drag]",
        className,
      )}
    >
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="size-8 rounded-lg"
              aria-label={t("common:app_back")}
              disabled={!canGoBack}
              onClick={() => goBackInAppHistory()}
            />
          }
        >
          <ArrowLeftIcon className="size-4" />
        </TooltipTrigger>
        <TooltipPopup side="bottom">
          {t("common:back")}
          {backShortcutLabel})
        </TooltipPopup>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="size-8 rounded-lg"
              aria-label={t("common:app_forward")}
              disabled={!canGoForward}
              onClick={() => goForwardInAppHistory()}
            />
          }
        >
          <ArrowRightIcon className="size-4" />
        </TooltipTrigger>
        <TooltipPopup side="bottom">
          {t("common:forward")}
          {forwardShortcutLabel})
        </TooltipPopup>
      </Tooltip>
    </div>
  );
}
