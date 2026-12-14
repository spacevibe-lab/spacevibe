// FILE: SidebarMetaChip.tsx
// Purpose: Tooltip-backed meta badges shown on thread rows (handoff, fork, temporary, etc.).
// Layer: Sidebar UI primitive
// Exports: SidebarMetaChip, SidebarMetaChipStack, SidebarMetaChipPlaceholder

import type { ReactNode } from "react";
import { Tooltip, TooltipPopup, TooltipTrigger } from "./ui/tooltip";

// Match the hover actions' 20px slots and 8px gap; glyphs match the provider avatar.
const CHIP_SLOT = "inline-flex size-5 shrink-0 items-center justify-center [&_svg]:size-3";
// The redesign's line-2 chips sit in a 16px line, so their slot shrinks to it (same 12px glyph).
const COMPACT_CHIP_SLOT = "inline-flex size-4 shrink-0 items-center justify-center [&_svg]:size-3";

function SidebarMetaChip({
  tooltip,
  compact,
  children,
}: {
  tooltip: string;
  compact: boolean;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={<span className={compact ? COMPACT_CHIP_SLOT : CHIP_SLOT}>{children}</span>}
      />
      <TooltipPopup side="top">{tooltip}</TooltipPopup>
    </Tooltip>
  );
}

export function SidebarMetaChipStack({
  chips,
  compact = false,
}: {
  chips: Array<{ id: string; tooltip: string; icon: ReactNode }>;
  /** Line-2 chips of the redesign's two-line row: 16px slots, no placeholder when empty. */
  compact?: boolean;
}) {
  if (chips.length === 0) {
    return compact ? null : <SidebarMetaChipPlaceholder />;
  }
  return (
    <div
      className={
        compact
          ? "inline-flex shrink-0 items-center gap-1"
          : "inline-flex shrink-0 items-center gap-2"
      }
    >
      {chips.map((chip) => (
        <SidebarMetaChip key={chip.id} tooltip={chip.tooltip} compact={compact}>
          {chip.icon}
        </SidebarMetaChip>
      ))}
    </div>
  );
}

/** Keeps trailing meta column width stable when a row has no badges. */
function SidebarMetaChipPlaceholder() {
  return <span className={CHIP_SLOT} />;
}
