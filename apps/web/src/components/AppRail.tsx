// FILE: AppRail.tsx
// Purpose: The thread sidebar's icon navigation: a top row (Home, Spaces, route destinations,
//          shortcuts, "...") under the sidebar header and a bottom row (usage, theme, Help,
//          update, Settings) pinned to the sidebar foot.
// Layer: App shell component
// Exports: AppRailNav, AppRailFooter, AppRailItem and the shared button tokens
// Depends on: SidebarIconButton and the shared sidebar row tokens. ThreadSidebar owns the
//             items and their handlers and renders both rows, so no handler moves out of it.

import { type ComponentType, type MouseEvent, type ReactNode, type Ref } from "react";

import { TasksCoachmark } from "./OneTimeCoachmark";
import type { RailItemId } from "~/appRail.logic";
import { useEditorRailStore, type EditorRailItem } from "~/editorRailStore";
import { createCentralIconComponent } from "~/lib/central-icons";
import {
  CanvasIcon,
  ClockIcon,
  CodeReviewIcon,
  FoldersIcon,
  HomeIcon,
  HubIcon,
  InboxIcon,
  TasksIcon,
} from "~/lib/icons";
import { projectAppearanceKey, type ProjectAppearance } from "~/lib/projectAppearance";
import { cn } from "~/lib/utils";
import { SIDEBAR_SECTION_LABEL_TONE_CLASS_NAME } from "~/sidebarRowStyles";
import { ProjectSidebarIcon } from "./ProjectSidebarIcon";
import type { SidebarActionBadge } from "./Sidebar.logic";
import { SidebarIconButton } from "./SidebarIconButton";
import { useTranslation } from "~/i18n";

type RailGlyph = ComponentType<{ className?: string }>;
/** A rail button's glyph pair: outline at rest, filled while active (like Codex). */
export type AppRailGlyphs = { readonly idle: RailGlyph; readonly active: RailGlyph };

// Glyph components are cached so a shortcut keeps one component identity across renders.
const glyphCache = new Map<string, AppRailGlyphs>();

/** Rail glyphs for a Central icon name (rail items and Space shortcuts). */
export function railCentralGlyphs(name: string): AppRailGlyphs {
  const cacheKey = `central:${name}`;
  const cached = glyphCache.get(cacheKey);
  if (cached) return cached;
  const glyphs = {
    idle: createCentralIconComponent(name),
    active: createCentralIconComponent(name, "fill"),
  };
  glyphCache.set(cacheKey, glyphs);
  return glyphs;
}

/** Rail glyphs for a project shortcut: the same glyph its sidebar row shows. */
export function railProjectGlyphs(
  cwd: string,
  appearance: ProjectAppearance | null,
): AppRailGlyphs {
  const cacheKey = `project:${cwd}:${projectAppearanceKey(appearance)}`;
  const cached = glyphCache.get(cacheKey);
  if (cached) return cached;
  function ProjectRailGlyph({ className }: { className?: string }) {
    return (
      <ProjectSidebarIcon
        cwd={cwd}
        expanded={false}
        appearance={appearance}
        {...(className ? { glyphClassName: className } : {})}
      />
    );
  }
  const glyphs = { idle: ProjectRailGlyph, active: ProjectRailGlyph };
  glyphCache.set(cacheKey, glyphs);
  return glyphs;
}

/** A rail item whose glyph has no solid twin: the same icon at rest and while active. */
const sameGlyphs = (glyph: RailGlyph): AppRailGlyphs => ({ idle: glyph, active: glyph });

/** Hugeicons rail items: the same stroke glyph at rest and active. */
type HugeiconRailItemId =
  | "home"
  | "canvas"
  | "inbox"
  | "pullRequests"
  | "automations"
  | "tasks"
  | "spaces"
  | "studio";
const RAIL_HUGEICON_GLYPHS: Record<HugeiconRailItemId, AppRailGlyphs> = {
  home: sameGlyphs(HomeIcon),
  canvas: sameGlyphs(CanvasIcon),
  inbox: sameGlyphs(InboxIcon),
  pullRequests: sameGlyphs(CodeReviewIcon),
  automations: sameGlyphs(ClockIcon),
  tasks: sameGlyphs(TasksIcon),
  spaces: sameGlyphs(FoldersIcon),
  // Hubs (stored id "studio"): the Hugeicons `dashboard-circle` circles.
  studio: sameGlyphs(HubIcon),
};

/** Central glyphs matching the Codex rail for the remaining fixed rail items. */
const RAIL_ITEM_GLYPH_NAMES: Record<Exclude<RailItemId, HugeiconRailItemId>, string> = {
  kanban: "columns-3-wide",
  settings: "settings-gear-4",
};

function isHugeiconRailItem(id: RailItemId): id is HugeiconRailItemId {
  return id in RAIL_HUGEICON_GLYPHS;
}

export function railItemGlyphs(id: RailItemId): AppRailGlyphs {
  if (isHugeiconRailItem(id)) return RAIL_HUGEICON_GLYPHS[id];
  return railCentralGlyphs(RAIL_ITEM_GLYPH_NAMES[id]);
}

/** The rail's "more" glyph (Codex's "…"). */
export const RAIL_MORE_GLYPHS = railCentralGlyphs("dot-grid-1x3-horizontal");

export type AppRailItem = {
  /** A rail item id, or a shortcut key ("space:…" / "project:…"). */
  readonly id: string;
  readonly glyphs: AppRailGlyphs;
  readonly label: string;
  readonly badge: SidebarActionBadge | null;
  readonly active: boolean;
  readonly onSelect: () => void;
  readonly onMouseEnter?: (() => void) | undefined;
  readonly onFocus?: (() => void) | undefined;
};

/** Rail glyph size, shared with controls rendered into the rows (the Help menu). */
export const APP_RAIL_GLYPH_CLASS_NAME = "size-5";

/** Rail button box and active/idle tone, shared with controls rendered into the rows.
 *  Idle glyphs rest on the section-label grey; hover, keyboard focus and the active item are
 *  full ink. The active item is a 1px outline with no fill; hover and focus draw it fainter. */
export function appRailButtonClassName(active: boolean): string {
  return cn(
    "size-9 rounded-xl border border-transparent outline-none focus-visible:ring-0 hover:bg-transparent",
    active
      ? "border-[var(--color-border-heavy)] text-foreground"
      : cn(
          SIDEBAR_SECTION_LABEL_TONE_CLASS_NAME,
          "hover:border-[var(--color-border)] hover:text-foreground focus-visible:border-[var(--color-border)] focus-visible:text-foreground",
        ),
  );
}

export const APP_RAIL_LABEL_KEYS = {
  home: "common:home",
  spaces: "common:spaces",
  inbox: "workspace:inbox",
  canvas: "workspace:canvasTitle",
  kanban: "workspace:view_kanban",
  tasks: "chat:tasks",
  pullRequests: "workspace:codeReview",
  automations: "automation:detail_breadcrumb",
  studio: "common:hubs",
  settings: "workspace:toast_settings",
  "editor:file": "workspace:toolCallDetails_filesSection",
  "editor:diff": "workspace:toolCallDetails_diffSection",
  "editor:search": "workspace:primaryActions_search",
} as const satisfies Record<RailItemId | `editor:${EditorRailItem["id"]}`, string>;

type RailTooltipSide = "top" | "bottom";

function AppRailButton({ item, tooltipSide }: { item: AppRailItem; tooltipSide: RailTooltipSide }) {
  const { t } = useTranslation();

  const labelKey = Object.hasOwn(APP_RAIL_LABEL_KEYS, item.id)
    ? APP_RAIL_LABEL_KEYS[item.id as keyof typeof APP_RAIL_LABEL_KEYS]
    : undefined;
  const itemLabel = labelKey ? t(labelKey) : item.label;
  const label = item.badge
    ? t("common:symbol9", { value0: itemLabel, value1: item.badge.accessibleLabel })
    : itemLabel;
  const glyphs = item.glyphs;
  const button = (
    <SidebarIconButton
      icon={item.active ? glyphs.active : glyphs.idle}
      iconClassName={APP_RAIL_GLYPH_CLASS_NAME}
      label={label}
      size="lg"
      tooltip={item.id === "tasks" ? undefined : label}
      tooltipSide={tooltipSide}
      aria-current={item.active ? "page" : undefined}
      className={appRailButtonClassName(item.active)}
      onClick={item.onSelect}
      {...(item.onMouseEnter ? { onMouseEnter: item.onMouseEnter } : {})}
      {...(item.onFocus ? { onFocus: item.onFocus } : {})}
    />
  );
  return (
    // The app tour finds rail destinations by their item id.
    <div className="relative shrink-0" data-app-tour={item.id}>
      {item.id === "tasks" ? (
        <TasksCoachmark tooltip={label} tooltipSide={tooltipSide}>
          {button}
        </TasksCoachmark>
      ) : (
        button
      )}
      {/* Same corner dot as the Activity bell's unread marker; the count is in the tooltip. */}
      {item.badge ? (
        <span
          aria-hidden
          className="pointer-events-none absolute top-1 right-1 size-1.5 rounded-full bg-[var(--color-text-accent)]"
        />
      ) : null}
    </div>
  );
}

/** The editor view's Files / Diff / Search as rail items (see editorRailStore). */
function editorRailItem(item: EditorRailItem): AppRailItem {
  return {
    id: `editor:${item.id}`,
    glyphs: sameGlyphs(item.glyph),
    label: item.label,
    badge: null,
    active: item.active,
    onSelect: item.onSelect,
  };
}

const ROW_SEPARATOR_CLASS_NAME = "mx-0.5 h-5 w-px shrink-0 bg-[var(--app-rail-inset-border)]";

type AppRailNavProps = {
  items: ReadonlyArray<AppRailItem>;
  /** Spaces and projects the user added from the "…" menu, after the fixed items. */
  shortcuts: ReadonlyArray<AppRailItem>;
  /** The "…" menu trigger, after the shortcuts. */
  moreSlot?: ReactNode;
  /** The row's element; anchors the Customize popover. */
  navRef?: Ref<HTMLElement>;
  /** Right-click on the row (offers "Customize"). */
  onContextMenu?: ((event: MouseEvent) => void) | undefined;
};

/** The top row under the sidebar header. It wraps onto a second line when the items
 *  outgrow the sidebar's width, so the "…" menu and every shortcut stay visible. */
export function AppRailNav({ items, shortcuts, moreSlot, navRef, onContextMenu }: AppRailNavProps) {
  const { t } = useTranslation();

  // While an editor view is open its panes take the row's active slot: the
  // fixed items stay reachable but none reads as the current section.
  const editorItems = useEditorRailStore((store) => store.items);
  const fixedItems = editorItems ? items.map((item) => ({ ...item, active: false })) : items;
  return (
    <nav
      ref={navRef}
      aria-label={t("common:primary")}
      onContextMenu={onContextMenu}
      className="flex shrink-0 flex-wrap items-center gap-1 px-2 pt-0.5 pb-2 font-system-ui"
    >
      {fixedItems.map((item) => (
        <AppRailButton key={item.id} item={item} tooltipSide="bottom" />
      ))}
      {editorItems && editorItems.length > 0 ? (
        <div
          role="group"
          aria-label={t("workspace:editorPanes")}
          className="flex shrink-0 flex-wrap items-center gap-1"
        >
          <div aria-hidden className={ROW_SEPARATOR_CLASS_NAME} />
          {editorItems.map((item) => (
            <AppRailButton key={item.id} item={editorRailItem(item)} tooltipSide="bottom" />
          ))}
        </div>
      ) : null}
      {shortcuts.length > 0 ? (
        <>
          <div aria-hidden className={ROW_SEPARATOR_CLASS_NAME} />
          {shortcuts.map((item) => (
            <AppRailButton key={item.id} item={item} tooltipSide="bottom" />
          ))}
        </>
      ) : null}
      {moreSlot}
    </nav>
  );
}

type AppRailFooterProps = {
  /** Controls before the pinned items (update, usage rings, theme toggle, Help). They wrap
   *  onto a second line when they outgrow the sidebar's width, so none is ever hidden. */
  children?: ReactNode;
  /** Items pinned to the row's end (Settings); they never scroll away. */
  items: ReadonlyArray<AppRailItem>;
};

/** The bottom row pinned to the sidebar foot; tooltips and popovers open upward. */
export function AppRailFooter({ children, items }: AppRailFooterProps) {
  return (
    <div className="flex shrink-0 items-end gap-1 px-2 pt-1 pb-2 font-system-ui">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">{children}</div>
      {items.map((item) => (
        <AppRailButton key={item.id} item={item} tooltipSide="top" />
      ))}
    </div>
  );
}
