// FILE: ThreadTerminalStrip.tsx
// Purpose: The chat's terminal: a strip of shell tabs under the chat, or the whole column
//          while maximized. One element serves both, so resizing never remounts a shell.
// Layer: Chat shell UI

import { lazy, type ReactNode, Suspense } from "react";

import { useTranslation } from "~/i18n";
import { CollapseToPaneIcon, OpenFullSizeIcon, PlusIcon, XIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import { type ThreadTerminalState } from "~/terminalStateStore";
import { resolveTerminalVisualIdentityMap } from "~/terminalVisualIdentity";

import TerminalActivityIndicator from "../terminal/TerminalActivityIndicator";
import TerminalIdentityIcon from "../terminal/TerminalIdentityIcon";
import type { ThreadTerminalDrawerProps } from "../ThreadTerminalDrawer";
import { ShortcutKbd } from "../ui/kbd";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";
import { ChatHeaderIconButton, SurfaceTabChip, SurfaceTabStrip } from "./chatHeaderControls";

// xterm and its addons are ~223 KB gzip: loading them lazily keeps them out of the initial
// chat bundle until a terminal is first opened.
const ThreadTerminalDrawer = lazy(() => import("../ThreadTerminalDrawer"));

function StripButton(props: {
  label: string;
  shortcutLabel?: string | null | undefined;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <ChatHeaderIconButton label={props.label} tone="surface" onClick={props.onClick}>
            {props.children}
          </ChatHeaderIconButton>
        }
      />
      <TooltipPopup side="top">
        {props.label}
        {props.shortcutLabel ? (
          <ShortcutKbd shortcutLabel={props.shortcutLabel} className="ml-1.5" />
        ) : null}
      </TooltipPopup>
    </Tooltip>
  );
}

export function ThreadTerminalStrip(props: {
  terminalState: ThreadTerminalState;
  drawerKey: string;
  drawerProps: Omit<ThreadTerminalDrawerProps, "isVisible" | "autoFocus" | "surface">;
  visible: boolean;
  maximized: boolean;
  /**
   * Terminal-first threads and the editor rail: the terminal is the whole column, on the
   * pane's own surface. They get the tab row only once the thread has several shells.
   */
  fillsColumn: boolean;
  autoFocus: boolean;
  hideShortcutLabel: string | null;
  onSelectTerminal: (terminalId: string) => void;
  onCloseTerminal: (terminalId: string) => void;
  onNewTerminal: () => void;
  onToggleMaximized: () => void;
  onHide: () => void;
}) {
  const { t } = useTranslation();
  const { terminalState } = props;
  const identities = resolveTerminalVisualIdentityMap(terminalState);
  const showTabRow = !props.fillsColumn || terminalState.terminalIds.length > 1;

  return (
    <div
      data-terminal-strip={props.maximized ? "maximized" : "strip"}
      data-terminal-thread={props.drawerProps.threadId}
      inert={!props.visible}
      className={cn(
        "flex min-h-0 min-w-0 flex-col",
        props.fillsColumn
          ? "absolute inset-0 transition-all duration-200 ease-out"
          : "app-terminal-strip app-content-surface",
        !props.visible
          ? "pointer-events-none absolute inset-0 opacity-0"
          : props.maximized
            ? "absolute inset-0"
            : "relative h-60 max-h-[50%] w-full shrink-0",
        props.fillsColumn && (props.visible ? "translate-y-0 opacity-100" : "translate-y-1"),
      )}
    >
      <div className={cn("h-10 shrink-0 items-center gap-1 px-2", showTabRow ? "flex" : "hidden")}>
        <SurfaceTabStrip className="flex-1" activeKey={terminalState.activeTerminalId}>
          {terminalState.terminalIds.map((terminalId) => {
            const identity = identities.get(terminalId);
            if (!identity) return null;
            return (
              <SurfaceTabChip
                key={terminalId}
                active={terminalId === terminalState.activeTerminalId}
                title={identity.title}
                label={identity.title}
                labelClassName="max-w-40"
                icon={<TerminalIdentityIcon iconKey={identity.iconKey} className="size-3.5" />}
                trailing={
                  identity.state === "idle" ? null : (
                    <TerminalActivityIndicator state={identity.state} />
                  )
                }
                closeLabel={t("common:closeNamedItem", { title: identity.title })}
                onSelect={() => props.onSelectTerminal(terminalId)}
                onClose={() => props.onCloseTerminal(terminalId)}
              />
            );
          })}
        </SurfaceTabStrip>
        <StripButton label={t("workspace:terminalStrip_newTab")} onClick={props.onNewTerminal}>
          <PlusIcon />
        </StripButton>
        {props.fillsColumn ? null : (
          <StripButton
            label={t(
              props.maximized
                ? "workspace:terminalStrip_restore"
                : "workspace:terminalStrip_maximize",
            )}
            onClick={props.onToggleMaximized}
          >
            {props.maximized ? <CollapseToPaneIcon /> : <OpenFullSizeIcon />}
          </StripButton>
        )}
        <StripButton
          label={t("workspace:terminalStrip_hide")}
          shortcutLabel={props.hideShortcutLabel}
          onClick={props.onHide}
        >
          <XIcon />
        </StripButton>
      </div>
      <div className="min-h-0 flex-1">
        <Suspense fallback={null}>
          <ThreadTerminalDrawer
            key={props.drawerKey}
            {...props.drawerProps}
            {...(props.fillsColumn ? {} : { surface: "terminal" as const })}
            autoFocus={props.autoFocus}
            isVisible={props.visible}
          />
        </Suspense>
      </div>
    </div>
  );
}
