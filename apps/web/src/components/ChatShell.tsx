import type { ComponentProps, CSSProperties } from "react";
import { CHAT_SURFACE_HEADER_HEIGHT_PX } from "@spacevibe/shared/desktopChrome";
import { APP_RAIL_ENABLED } from "~/appRail.logic";
import { useWorkspaceSidebarEnabled } from "~/featureFlags";
import { SidebarProvider } from "./ui/sidebar";

/** Default thread sidebar width; a width the user resized to is restored over it. */
const THREAD_SIDEBAR_DEFAULT_WIDTH = "230px";
/** The workspace redesign's sidebar card (DESIGN.md section 9). */
const WORKSPACE_SIDEBAR_DEFAULT_WIDTH = "240px";

/** Local and remote content use the same shell surfaces and sidebar geometry. */
export function ChatShell(props: ComponentProps<typeof SidebarProvider>) {
  const open = props.controls?.open ?? props.open ?? props.defaultOpen ?? true;
  const workspaceSidebar = useWorkspaceSidebarEnabled();
  return (
    <SidebarProvider
      {...props}
      className="h-svh overflow-hidden bg-[var(--app-rail-shell-background)]"
      style={
        {
          "--app-top-strip-height": `${CHAT_SURFACE_HEADER_HEIGHT_PX}px`,
          "--sidebar-width": workspaceSidebar
            ? WORKSPACE_SIDEBAR_DEFAULT_WIDTH
            : THREAD_SIDEBAR_DEFAULT_WIDTH,
        } as CSSProperties
      }
      data-sidebar-side="left"
      data-sidebar-layout="rail"
      data-app-rail={APP_RAIL_ENABLED ? "on" : "off"}
      data-shell-sidebar-state={open ? "expanded" : "collapsed"}
    />
  );
}
