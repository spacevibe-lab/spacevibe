// FILE: AppNavigationButtons.tsx
// Purpose: Renders Electron-only browser-style route back/forward controls. Plain web builds
//          leave them to the browser's own back and forward.
// Layer: Shared web shell chrome
// Depends on: appNavigation history helpers, header Button/Tooltip primitives

import { ArrowLeftIcon, ArrowRightIcon } from "~/lib/icons";
import { goBackInAppHistory, goForwardInAppHistory, useAppNavigationState } from "~/appNavigation";
import { isDesktopPresentation } from "~/lib/hosts/workspacePresentation";
import { cn, isMacNavigatorPlatform } from "~/lib/utils";
import { Button } from "./ui/button";
import { ShortcutTooltip } from "./ui/shortcut-tooltip";
import { Tooltip, TooltipPopup, TooltipTrigger } from "./ui/tooltip";
import { useTranslation } from "~/i18n";

export function AppNavigationButtons({ className }: { className?: string }) {
  const { t } = useTranslation();

  const { canGoBack, canGoForward } = useAppNavigationState();
  const isMac = isMacNavigatorPlatform();
  const backShortcutLabel = isMac ? "⌘[" : t("common:altLeft");
  const forwardShortcutLabel = isMac ? "⌘]" : t("common:altRight");

  if (!isDesktopPresentation) {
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
          <ShortcutTooltip label={t("common:back")} shortcut={backShortcutLabel} />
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
          <ShortcutTooltip label={t("common:forward")} shortcut={forwardShortcutLabel} />
        </TooltipPopup>
      </Tooltip>
    </div>
  );
}
