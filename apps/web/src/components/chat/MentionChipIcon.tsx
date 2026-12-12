// FILE: MentionChipIcon.tsx
// Purpose: Shared icon renderer for mention chips. Keeps file, folder, and
//          plugin glyphs identical between Lexical composer chips and React
//          sent-message chips.
// Layer: UI shared component/helper
// Exports: MentionChipIcon, createMentionChipIconElement

import { renderStaticMarkup } from "~/lib/renderStaticMarkup";
import { getFileIconName, inferEntryKindFromPath } from "~/file-icons";
import {
  findThreadProviderMentionReferenceForToken,
  resolveMentionChipKind,
  threadIdFromProviderMentionReference,
  type MentionChipKind,
} from "~/lib/composerMentions";
import { NamedIcon, createNamedIconElement } from "~/lib/namedIcons";
import { MessageCircleIcon, PluginIcon, FolderIcon } from "~/lib/icons";
import { COMPOSER_INLINE_MENTION_CHIP_ICON_CLASS_NAME } from "../composerInlineChip";
import type { ProviderMentionReference } from "@spacevibe/contracts";
import { threadIdFromThreadMentionPath } from "@spacevibe/shared/threadMentions";
import { useStore } from "~/store";
import { resolveThreadDisplayProvider } from "~/lib/threadDisplayProvider";
import { ProviderIcon } from "../ProviderIcon";
import { ConnectorIcon } from "../ConnectorIcon";

export type { MentionChipKind };

// Folders have no stored name (null): they render the registry's folder icon.
function composerMentionChipIconName(path: string, kind: MentionChipKind = "path"): string | null {
  if (kind === "plugin" || path.startsWith("plugin://")) {
    return "puzzle";
  }
  if (inferEntryKindFromPath(path) === "directory") {
    return null;
  }
  return getFileIconName(path);
}

// `theme` is retained for call-site compatibility but no longer affects icon
// selection (file icons are theme-agnostic `currentColor` glyphs).
// `className` lets callers size the glyph per surface (composer token vs timeline
// echo) while keeping the file/folder/plugin selection logic in one place.
export const MentionChipIcon = function MentionChipIcon(props: {
  path: string;
  theme: "light" | "dark";
  kind?: MentionChipKind;
  mentionReferences?: ReadonlyArray<ProviderMentionReference>;
  className?: string;
}) {
  const className = props.className ?? COMPOSER_INLINE_MENTION_CHIP_ICON_CLASS_NAME;
  const resolvedKind = resolveMentionChipKind(props.path, {
    ...(props.kind ? { kind: props.kind } : {}),
    ...(props.mentionReferences ? { mentionReferences: props.mentionReferences } : {}),
  });
  const threadMention = findThreadProviderMentionReferenceForToken(
    props.path,
    props.mentionReferences,
  );
  const threadId = threadMention
    ? threadIdFromProviderMentionReference(threadMention)
    : threadIdFromThreadMentionPath(props.path);
  const threadProvider = useStore((state) => {
    if (!threadId) return null;
    const thread = state.sidebarThreadSummaryById[threadId];
    return thread ? resolveThreadDisplayProvider(thread) : null;
  });
  if (resolvedKind === "thread") {
    return (
      <ProviderIcon
        provider={threadProvider}
        className={className}
        fallback={<MessageCircleIcon className={className} />}
      />
    );
  }
  if (resolvedKind === "plugin") {
    return <PluginIcon className={className} />;
  }
  if (resolvedKind === "connector") {
    return <ConnectorIcon name={props.path} className={className} />;
  }
  const kind = inferEntryKindFromPath(props.path);
  if (kind === "directory") {
    return <FolderIcon className={className} />;
  }
  // The file icon draws in `currentColor`, so it inherits the
  // chip's text color (it shares the filename's color) instead of a per-filetype
  // tint. `getFileIconName` already falls back to the bracket glyph when unknown.
  return <NamedIcon name={getFileIconName(props.path)} className={className} />;
};

// Lexical composer only — use a single named icon element (same as skill chips)
// so @ tokens align with / and $ tokens. User-message bubbles keep MentionChipIcon.
export function createMentionChipIconElement(
  path: string,
  kind: MentionChipKind = "path",
  className: string = COMPOSER_INLINE_MENTION_CHIP_ICON_CLASS_NAME,
): Element {
  const iconName = composerMentionChipIconName(path, kind);
  if (iconName === null) {
    const host = document.createElement("span");
    host.ariaHidden = "true";
    host.innerHTML = renderStaticMarkup(<FolderIcon aria-hidden="true" className={className} />);
    return host;
  }
  return (
    createNamedIconElement(iconName, className) ??
    createNamedIconElement("code-brackets", className) ??
    document.createElement("span")
  );
}
