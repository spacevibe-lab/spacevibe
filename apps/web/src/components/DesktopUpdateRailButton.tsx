import type { DesktopUpdateState } from "@spacevibe/contracts";
import { UpdateDownloadIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import { appRailButtonClassName } from "./AppRail";
import {
  getDesktopUpdateButtonTooltip,
  getDesktopUpdateDownloadPercent,
  isDesktopUpdateButtonDisabled,
} from "./desktopUpdate.logic";
import { SidebarIconButton } from "./SidebarIconButton";

/** Rail presentation; Sidebar retains updater subscription and action ownership. */
export function DesktopUpdateRailButton({
  state,
  installing,
  onClick,
  placement = "rail",
}: {
  state: DesktopUpdateState;
  installing: boolean;
  onClick: () => void;
  /** "header" is the compact variant for the sidebar logo row's icon cluster. */
  placement?: "rail" | "header";
}) {
  const inHeader = placement === "header";
  const label = getDesktopUpdateButtonTooltip(state, { installing });
  const disabled = isDesktopUpdateButtonDisabled(state) || installing;
  const percent = getDesktopUpdateDownloadPercent(state);
  return (
    <SidebarIconButton
      icon={UpdateDownloadIcon}
      label={label}
      tooltip={label}
      tooltipSide={inHeader ? "bottom" : "right"}
      size={inHeader ? "header" : "lg"}
      aria-disabled={disabled || undefined}
      disabled={disabled}
      className={cn(
        inHeader
          ? "w-auto min-w-6 items-center justify-center outline-none hover:bg-[var(--sidebar-accent)] focus-visible:bg-[var(--sidebar-accent)]"
          : cn(appRailButtonClassName(false), "w-auto min-w-9 max-w-full"),
        disabled && "cursor-not-allowed",
      )}
      onClick={onClick}
    >
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-full text-white",
          inHeader ? "min-h-5 min-w-5 px-1" : "min-h-7 min-w-7",
          state.flavor === "beta" ? "bg-[image:var(--beta-gradient)]" : "bg-[var(--info)]",
        )}
      >
        {percent !== null ? (
          <span className="text-ui-2xs font-semibold leading-none tabular-nums">{percent}%</span>
        ) : (
          <UpdateDownloadIcon className={inHeader ? "size-3" : "size-4"} />
        )}
      </span>
    </SidebarIconButton>
  );
}
