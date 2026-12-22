// FILE: projectPin.ts
// Purpose: Pin or unpin a project: the local pin first, then the server, restoring on failure.
// Layer: Web project actions
// Exports: changeProjectPin

import { MAX_PINNED_PROJECTS, type ProjectId } from "@spacevibe/contracts";

import { derivePinnedProjectIdsForSidebar } from "../components/Sidebar.logic";
import { t } from "../i18n";
import { ensureNativeApi } from "../nativeApi";
import { usePinnedProjectsStore } from "../pinnedProjectsStore";
import { useStore } from "../store";
import { newCommandId } from "./utils";

/**
 * Sends a project pin change while it is marked in `pending`. Refuses a pin past the limit; a
 * failed write restores the local pin to the server's value and rethrows; the mark clears
 * either way.
 */
export async function changeProjectPin(
  projectId: ProjectId,
  isPinned: boolean,
  pending: Map<ProjectId, boolean>,
): Promise<void> {
  const pins = usePinnedProjectsStore.getState();
  const pinnedIds = derivePinnedProjectIdsForSidebar({
    projects: useStore.getState().projects.filter((project) => project.kind === "project"),
    persistedPinnedProjectIds: pins.pinnedProjectIds,
    optimisticPinnedStateByProjectId: pending,
  });
  const atLimit = !pinnedIds.includes(projectId) && pinnedIds.length >= MAX_PINNED_PROJECTS;
  if (isPinned && (atLimit || !pins.pinProject(projectId)))
    throw new Error(t("workspace:youCanPinUpToProjects", { value0: MAX_PINNED_PROJECTS }));
  if (!isPinned) pins.unpinProject(projectId);
  pending.set(projectId, isPinned);
  try {
    await ensureNativeApi().orchestration.dispatchCommand({
      type: "project.meta.update",
      commandId: newCommandId(),
      projectId,
      isPinned,
    });
  } catch (error) {
    if (useStore.getState().projects.find((project) => project.id === projectId)?.isPinned === true)
      pins.pinProject(projectId);
    else pins.unpinProject(projectId);
    throw error;
  } finally {
    pending.delete(projectId);
  }
}
