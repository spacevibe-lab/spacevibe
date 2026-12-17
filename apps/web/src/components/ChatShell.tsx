import { useEffect, type ComponentProps, type CSSProperties } from "react";
import { CHAT_SURFACE_HEADER_HEIGHT_PX } from "@spacevibe/shared/desktopChrome";
import { APP_RAIL_ENABLED } from "~/appRail.logic";
import { startMainColumnStage } from "~/lib/mainColumnStage";
import { SidebarProvider } from "./ui/sidebar";

/** Default sidebar card width (DESIGN.md section 9); a width the user resized to is restored over it. */
const WORKSPACE_SIDEBAR_DEFAULT_WIDTH = "240px";

/** Local and remote content use the same shell surfaces and sidebar geometry. */
export function ChatShell(props: ComponentProps<typeof SidebarProvider>) {
  // One observer publishes the main column rect for dialogs (lib/mainColumnStage.ts).
  useEffect(() => startMainColumnStage(), []);
  const open = props.controls?.open ?? props.open ?? props.defaultOpen ?? true;
  return (
    <SidebarProvider
      {...props}
      className="h-svh overflow-hidden bg-[var(--app-rail-shell-background)]"
      style={
        {
          "--app-top-strip-height": `${CHAT_SURFACE_HEADER_HEIGHT_PX}px`,
          "--sidebar-width": WORKSPACE_SIDEBAR_DEFAULT_WIDTH,
        } as CSSProperties
      }
      data-sidebar-side="left"
      data-sidebar-layout="rail"
      data-app-rail={APP_RAIL_ENABLED ? "on" : "off"}
      data-shell-sidebar-state={open ? "expanded" : "collapsed"}
    />
  );
}
