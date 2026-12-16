// FILE: SettingsPageBlock.tsx
// Purpose: One group of a page whose groups mix sections (Chats, System), placed in the
//          page body by the page's block order (`SETTINGS_PAGE_BLOCKS`), so groups drawn by
//          different views interleave in the approved order.
// Layer: Settings UI
// Exports: SettingsPageBlock

import type { ReactNode } from "react";

import {
  settingsPageBlockOrder,
  type ComposedSettingsPageId,
  type SettingsPageBlockId,
} from "~/settingsPages";

export function SettingsPageBlock<P extends ComposedSettingsPageId>(props: {
  page: P;
  block: SettingsPageBlockId<P>;
  /** A deep-link anchor, for the block that stands for a section on the page. */
  id?: string;
  children: ReactNode;
}) {
  return (
    <div
      id={props.id}
      className="scroll-mt-6 empty:hidden"
      style={{ order: settingsPageBlockOrder(props.page, props.block) }}
    >
      {props.children}
    </div>
  );
}
