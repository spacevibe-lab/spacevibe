// FILE: CanvasProLocked.tsx
// Purpose: Fallback view when a connected host does not serve Design Canvas.
// Layer: Canvas UI
// Exports: CanvasProLockedState, CanvasRouteGate, CanvasDockPaneLocked

import type { ThreadId } from "@spacevibe/contracts";
import type { ReactNode } from "react";
import { useTranslation } from "~/i18n";
import { CanvasIcon } from "~/lib/icons";
import { useRightDockStore } from "~/rightDockStore";
import { DockPaneHeader } from "../chat/DockPaneHeader";
import { PanelStateMessage } from "../chat/PanelStateMessage";
import { WorkspaceSurfaceComputerPicker } from "../hosts/ComputerPicker";
import { RouteInsetSurface } from "../RouteInsetSurface";
import { RouteSurface, RouteSurfaceHeader } from "../RouteSurface";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "../ui/empty";
import { useDesignCanvasAccess } from "./designCanvasAccess";

export function CanvasProLockedState() {
  const { t } = useTranslation();
  return (
    <Empty data-canvas-pro-locked="">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <CanvasIcon />
        </EmptyMedia>
        <EmptyTitle className="text-ui-lg">{t("workspace:canvasTitle")}</EmptyTitle>
        <EmptyDescription>{t("workspace:canvasHostUnavailable")}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}

export function CanvasRouteGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const access = useDesignCanvasAccess();
  if (access === "granted") return children;
  return (
    <RouteInsetSurface>
      <RouteSurface>
        <RouteSurfaceHeader>
          <div className="no-drag flex min-w-0 flex-1 items-center gap-2">
            <CanvasIcon className="size-5 shrink-0" />
            <h1 className="text-ui-lg font-medium">{t("workspace:canvasTitle")}</h1>
            <WorkspaceSurfaceComputerPicker path="/canvas" />
          </div>
        </RouteSurfaceHeader>
        {access === "locked" ? (
          <CanvasProLockedState />
        ) : (
          <p className="m-auto p-6 text-center text-ui text-muted-foreground" role="status">
            {t("workspace:designLoading")}
          </p>
        )}
      </RouteSurface>
    </RouteInsetSurface>
  );
}

export function CanvasDockPaneLocked({
  hostThreadId,
  paneId,
  pending,
}: {
  hostThreadId: ThreadId;
  paneId: string;
  pending: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DockPaneHeader
        title={t("workspace:canvasTitle")}
        onClose={() => useRightDockStore.getState().closePane(hostThreadId, paneId)}
      />
      {pending ? (
        <PanelStateMessage>{t("workspace:designLoading")}</PanelStateMessage>
      ) : (
        <CanvasProLockedState />
      )}
    </div>
  );
}
