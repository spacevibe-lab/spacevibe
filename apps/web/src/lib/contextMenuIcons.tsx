// FILE: contextMenuIcons.tsx
// Purpose: Icons for imperative context menus, matching the glyphs the same actions use in React UI.
// Layer: web UI utility
// Exports: THREAD_CONTEXT_MENU_ICONS
// Why: Native menus cannot render React components, so named glyphs are passed by name and
//      registry icons are rendered to SVG markup from the same components the app shows.

import { renderStaticMarkup } from "./renderStaticMarkup";
import type { ReactElement } from "react";

import { THREAD_ARCHIVE_ICON } from "~/components/ThreadArchiveActionButton";
import {
  BELL_ICON_NAME,
  CircleCheckIcon,
  ClockIcon,
  COPY_ICON_NAME,
  DeviceLaptopIcon,
  EYE_OPEN_ICON_NAME,
  FolderOpenIcon,
  GitBranchIcon,
  HandoffIcon,
  PENCIL_ICON_NAME,
  PIN_ICON_NAME,
  TerminalIcon,
  Trash2,
  WorktreeIcon,
} from "./icons";

function lazyIconMarkup(render: () => ReactElement): () => string {
  let cached: string | undefined;
  return () => {
    cached ??= renderStaticMarkup(render());
    return cached;
  };
}

// Memoized getters keep SVG serialization off the cold-boot import path until a
// context menu actually opens.
const getHandoffIcon = lazyIconMarkup(() => <HandoffIcon />);
const getForkIcon = lazyIconMarkup(() => <GitBranchIcon />);
const getForkLocalIcon = lazyIconMarkup(() => <DeviceLaptopIcon />);
const getForkWorktreeIcon = lazyIconMarkup(() => <WorktreeIcon />);
const getGroupIcon = lazyIconMarkup(() => <FolderOpenIcon />);
const getSnoozeIcon = lazyIconMarkup(() => <ClockIcon />);
const getDoneIcon = lazyIconMarkup(() => <CircleCheckIcon />);
const getOpenInTerminalIcon = lazyIconMarkup(() => <TerminalIcon />);
const getArchiveIcon = lazyIconMarkup(() => <THREAD_ARCHIVE_ICON />);
const getDeleteIcon = lazyIconMarkup(() => <Trash2 />);

export const THREAD_CONTEXT_MENU_ICONS = {
  rename: PENCIL_ICON_NAME,
  pin: PIN_ICON_NAME,
  clearNotification: BELL_ICON_NAME,
  markUnread: EYE_OPEN_ICON_NAME,
  // Same glyph as the chat header's Hand off button.
  get handoff(): string {
    return getHandoffIcon();
  },
  // Fork shares the branch glyph (see GitForkIcon); its targets match the env-mode glyphs.
  get fork(): string {
    return getForkIcon();
  },
  get forkLocal(): string {
    return getForkLocalIcon();
  },
  get forkWorktree(): string {
    return getForkWorktreeIcon();
  },
  // Same glyph as the project rows' open folder.
  get group(): string {
    return getGroupIcon();
  },
  // Same glyph as the composer's snooze notice.
  get snooze(): string {
    return getSnoozeIcon();
  },
  // Same glyph as the row's hover Done button.
  get done(): string {
    return getDoneIcon();
  },
  copy: COPY_ICON_NAME,
  get openInTerminal(): string {
    return getOpenInTerminalIcon();
  },
  // Same glyph as the thread row's hover archive button.
  get archive(): string {
    return getArchiveIcon();
  },
  // Same glyph as the delete rows in the sidebar project and space menus.
  get delete(): string {
    return getDeleteIcon();
  },
} as const;
