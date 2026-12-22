// FILE: ProjectPicker.tsx
// Purpose: The folder selector beneath the new-chat composer. Mounts without the new-project props
//          (a Group's container chat, a chat that already started) pick a project or a folder;
//          mounts with them also pick a folder that is not a project yet, which waits on the draft
//          until the first send.
// Layer: Chat / empty-state entrypoint

import { memo } from "react";
import type { ProjectId } from "@spacevibe/contracts";

import { NewProjectPicker, type NewProjectPickerProps } from "./NewProjectPicker";

interface ProjectPickerProps {
  align?: "start" | "center" | "end";
  side?: "top" | "bottom";
  selectionMode?: "workspace-root" | "project";
  showResetToHome?: boolean;
  selectedProjectId?: ProjectId | null;
  selectedWorkspaceRoot?: string | null;
  onSelectProject?: ((projectId: ProjectId) => void | Promise<void>) | undefined;
  onSelectWorkspaceRoot?: ((workspaceRoot: string) => void) | undefined;
  onCreateProjectFromPath?: ((workspaceRoot: string) => void | Promise<void>) | undefined;
  onResetToHome?: (() => void | Promise<void>) | undefined;
  /**
   * The new-project flow: the draft's pending project and its handlers. Mounts without it (a
   * Group's container chat) never leave a pending project.
   */
  newProjectFlow?: NewProjectFlowProps | undefined;
}

export type NewProjectFlowProps = Pick<
  NewProjectPickerProps,
  | "pendingProject"
  | "onPickPendingProject"
  | "onClearPendingProject"
  | "onAddPendingWithoutChat"
  | "cloneProgress"
  | "onCancelClone"
  | "suggestions"
  | "resolveSpaceId"
  | "requestedComputer"
  | "folderDropActive"
  | "folderDropZoneId"
  | "dockSlot"
  | "open"
  | "onOpenChange"
>;

export const ProjectPicker = memo(function ProjectPicker(props: ProjectPickerProps) {
  const { newProjectFlow, ...pickerProps } = props;
  return <NewProjectPicker {...pickerProps} {...newProjectFlow} />;
});
