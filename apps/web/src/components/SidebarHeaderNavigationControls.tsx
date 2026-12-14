// FILE: SidebarHeaderNavigationControls.tsx
// Purpose: Single source for the leading chrome cluster (sidebar toggle + route arrows).
//          Under the workspace top bar switch the arrows leave the cluster for the route
//          header, where they show at all times; the cluster keeps only the toggle.
// Layer: Shared web shell chrome
// Depends on: Sidebar state plus AppNavigationButtons

import { DESKTOP_TOP_BAR_TRAFFIC_LIGHT_GUTTER_CSS_VAR } from "@spacevibe/shared/desktopChrome";
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  DESKTOP_TOP_BAR_TRAFFIC_LIGHT_GUTTER_CLASS,
  RAIL_LAYOUT_TOP_BAR_CLASS,
} from "~/hooks/useDesktopTopBarGutter";
import { useWorkspaceTopBarEnabled } from "~/featureFlags";
import { isDesktopPresentation } from "~/lib/hosts/workspacePresentation";
import { AppNavigationButtons } from "./AppNavigationButtons";
import { SIDEBAR_OFFCANVAS_MOTION_CLASS, SidebarTrigger, useSidebar } from "./ui/sidebar";
import { cn, getNavigatorPlatform, isLinuxPlatform } from "~/lib/utils";
import { useTranslation } from "~/i18n";

const LEADING_CONTROLS_CLASS = "flex shrink-0 items-center gap-0.5";

/**
 * The leading chrome cluster: the sidebar toggle followed by the route nav arrows.
 *
 * Keeping it in ONE component is what keeps every place it shows visually identical:
 * same trigger tone, icon size, and gap. The wrapper layout (hidden/md:flex, ml-auto, …)
 * varies per host, so it is passed in via `className`; the inner controls stay constant.
 */
export function SidebarLeadingControls({
  className,
  showToggle = true,
  showArrows = true,
}: {
  className?: string;
  showToggle?: boolean;
  showArrows?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <div className={cn(LEADING_CONTROLS_CLASS, className)}>
      {showToggle ? (
        <SidebarTrigger
          className="size-7 shrink-0 text-[var(--color-text-foreground-tertiary)] hover:text-foreground"
          aria-label={t("workspace:sidebar_toggleThreadSidebar")}
        />
      ) : null}
      {showArrows ? <AppNavigationButtons className="ms-0" /> : null}
    </div>
  );
}

/**
 * The workspace top bar puts the route arrows before the title on every route header at all
 * times (spec D22), so the cluster docked over the strip or a collapsed header is the toggle
 * alone. Web builds have no arrows, so there the cluster stays as it is.
 */
function useArrowsInRouteHeader(): boolean {
  return useWorkspaceTopBarEnabled() && isDesktopPresentation;
}

// A route top bar eases its leading padding along with the panel (see `.app-top-bar` in
// index.css), so a box measured as the toggle lands is still short of where it settles.
function pendingLeadingPaddingShift(anchor: HTMLElement, boundary: HTMLElement): number {
  let shift = 0;
  for (
    let element = anchor.parentElement;
    element && element !== boundary;
    element = element.parentElement
  ) {
    for (const animation of element.getAnimations?.() ?? []) {
      if (
        !(animation instanceof CSSTransition) ||
        animation.transitionProperty !== "padding-left" ||
        !(animation.effect instanceof KeyframeEffect)
      ) {
        continue;
      }
      const settled = Number.parseFloat(
        String(animation.effect.getKeyframes().at(-1)?.paddingLeft),
      );
      const current = Number.parseFloat(getComputedStyle(element).paddingLeft);
      if (Number.isFinite(settled) && Number.isFinite(current)) {
        shift += settled - current;
      }
    }
  }
  return shift;
}

type RegisterLeadingControlsAnchor = (element: HTMLElement) => () => void;
type RegisterRouteArrows = (element: HTMLElement, setLeads: (leads: boolean) => void) => () => void;

interface LeadingControlsDockValue {
  registerAnchor: RegisterLeadingControlsAnchor;
  registerArrows: RegisterRouteArrows;
}

const LeadingControlsDockContext = createContext<LeadingControlsDockValue | null>(null);

// Split panes mount several route headers; shell chrome belongs to the first in document order.
function firstInDocument(elements: Iterable<HTMLElement>): HTMLElement | null {
  let leading: HTMLElement | null = null;
  for (const candidate of elements) {
    if (!leading || candidate.compareDocumentPosition(leading) & Node.DOCUMENT_POSITION_FOLLOWING) {
      leading = candidate;
    }
  }
  return leading;
}

/**
 * Desktop shell owner of the cluster. The strip over the open panel and the route header
 * of a collapsed one each reserve the cluster's box with a {@link SidebarLeadingControlsSlot};
 * the dock paints the one real cluster over whichever box is mounted. Toggling the panel
 * therefore never remounts the buttons, and they do not ride the route column's slide:
 * the dock targets the box's settled position, not the one it has mid-transition.
 *
 * `routeColumn` is the element that slides with the panel, and `railSlot` the fixed rail
 * whose right edge is where that column settles once the panel is collapsed.
 */
export function SidebarLeadingControlsDock({
  routeColumn,
  railSlot,
  children,
}: {
  routeColumn: HTMLElement | null;
  railSlot: HTMLElement | null;
  children: ReactNode;
}) {
  const { isMobile } = useSidebar();
  const anchors = useRef(new Set<HTMLElement>());
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [position, setPosition] = useState<{ x: number; y: number; animate: boolean } | null>(null);
  const arrowHosts = useRef(new Map<HTMLElement, (leads: boolean) => void>());
  const arrowsInRouteHeader = useArrowsInRouteHeader();
  const registerAnchor = useCallback<RegisterLeadingControlsAnchor>((element) => {
    anchors.current.add(element);
    setAnchor(firstInDocument(anchors.current));
    return () => {
      anchors.current.delete(element);
      setAnchor(firstInDocument(anchors.current));
    };
  }, []);
  // The arrows render inline in the leading route header (they never leave it, so they ride
  // the route column like the title); every other header leaves them out.
  const registerArrows = useCallback<RegisterRouteArrows>((element, setLeads) => {
    const selectLeadingHost = () => {
      const leading = firstInDocument(arrowHosts.current.keys());
      for (const [host, setHostLeads] of arrowHosts.current) {
        setHostLeads(host === leading);
      }
    };
    arrowHosts.current.set(element, setLeads);
    selectLeadingHost();
    return () => {
      arrowHosts.current.delete(element);
      setLeads(false);
      selectLeadingHost();
    };
  }, []);

  useLayoutEffect(() => {
    if (!anchor) {
      setPosition(null);
      return;
    }
    const measure = () => {
      const rect = anchor.getBoundingClientRect();
      const x =
        routeColumn && railSlot && routeColumn.contains(anchor)
          ? rect.left -
            routeColumn.getBoundingClientRect().left +
            railSlot.getBoundingClientRect().right +
            pendingLeadingPaddingShift(anchor, routeColumn)
          : rect.left;
      const y = rect.top;
      setPosition((current) =>
        current && current.x === x && current.y === y ? current : { x, y, animate: !!current },
      );
    };
    measure();
    window.addEventListener("resize", measure);

    // The GNOME IPC reply can move the anchor through padding alone. The header class
    // and root gutter width are written separately, so either can change the offset.
    const topBar =
      isDesktopPresentation && isLinuxPlatform(getNavigatorPlatform())
        ? anchor.closest(`.app-shell-top-strip, .${RAIL_LAYOUT_TOP_BAR_CLASS}`)
        : null;
    let gutterObserver: MutationObserver | undefined;
    if (topBar) {
      const root = document.documentElement;
      const readGutter = () =>
        topBar.classList.contains(DESKTOP_TOP_BAR_TRAFFIC_LIGHT_GUTTER_CLASS)
          ? root.style.getPropertyValue(DESKTOP_TOP_BAR_TRAFFIC_LIGHT_GUTTER_CSS_VAR)
          : null;
      let gutter = readGutter();
      gutterObserver = new MutationObserver(() => {
        const nextGutter = readGutter();
        if (nextGutter === gutter) return;
        gutter = nextGutter;
        measure();
      });
      gutterObserver.observe(topBar, { attributeFilter: ["class"] });
      gutterObserver.observe(root, { attributeFilter: ["style"] });
    }
    return () => {
      gutterObserver?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [anchor, railSlot, routeColumn]);

  // Phones keep the cluster inside the host header (the drawer floats over content).
  const contextValue = useMemo(
    () => (isMobile ? null : { registerAnchor, registerArrows }),
    [isMobile, registerAnchor, registerArrows],
  );

  return (
    <LeadingControlsDockContext.Provider value={contextValue}>
      {/* Fixed painting must not put the leading controls after route content in tab order. */}
      {!isMobile && position ? (
        <div
          className={cn(
            "fixed top-0 left-0 z-30 font-system-ui [-webkit-app-region:no-drag]",
            // Where the two boxes differ (no traffic-light gutter), glide with the panel.
            position.animate &&
              cn(
                "transition-transform motion-reduce:transition-none",
                SIDEBAR_OFFCANVAS_MOTION_CLASS,
              ),
          )}
          style={{ transform: `translate3d(${position.x}px, ${position.y}px, 0)` }}
        >
          <SidebarLeadingControls showArrows={!arrowsInRouteHeader} />
        </div>
      ) : null}
      {children}
    </LeadingControlsDockContext.Provider>
  );
}

// Reserve the cluster's responsive footprint and exclude it while controls are shown.
// Electron applies drag rectangles in document order, after the earlier dock's no-drag box.
// An overflow-clipped inactive slot still has a border box, so it must not emit no-drag.
function SidebarLeadingControlsAnchor({
  register,
  active = true,
  showArrows = true,
}: {
  register: RegisterLeadingControlsAnchor;
  active?: boolean;
  showArrows?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(
    () => (active && ref.current ? register(ref.current) : undefined),
    [active, register],
  );

  return (
    <div
      ref={ref}
      aria-hidden
      className={cn(LEADING_CONTROLS_CLASS, active && "[-webkit-app-region:no-drag]")}
    >
      <div className="size-7 shrink-0 sm:size-6" />
      {isDesktopPresentation && showArrows ? (
        <div className="flex shrink-0 items-center gap-0.5">
          <div className="size-8 sm:size-7" />
          <div className="size-8 sm:size-7" />
        </div>
      ) : null}
    </div>
  );
}

/**
 * Where a host places the cluster: a reserved box under a
 * {@link SidebarLeadingControlsDock}, the cluster itself anywhere else.
 */
export function SidebarLeadingControlsSlot() {
  const dock = useContext(LeadingControlsDockContext);
  const showArrows = !useArrowsInRouteHeader();
  return dock ? (
    <SidebarLeadingControlsAnchor register={dock.registerAnchor} showArrows={showArrows} />
  ) : (
    <SidebarLeadingControls showArrows={showArrows} />
  );
}

/**
 * Host-header variant: only appears once the strip over the panel is gone (sidebar
 * collapsed, or mobile where the drawer floats over content).
 *
 * Under a {@link SidebarLeadingControlsDock} the reserved box stays mounted and opens along
 * the inline axis in step with the panel's slide, so the title next to it glides to its new
 * offset instead of jumping there on the toggle. `collapsedGapClassName` is the negative
 * end margin that cancels the host row's flex gap while the box is closed (a zero-width
 * flex item still takes a gap); `className` pads the open box.
 */
export function SidebarHeaderNavigationControls({
  className,
  collapsedGapClassName,
}: {
  className?: string;
  collapsedGapClassName?: string;
}) {
  const { isMobile, open } = useSidebar();
  const dock = useContext(LeadingControlsDockContext);
  const arrowsInRouteHeader = useArrowsInRouteHeader();
  const shown = isMobile || !open;

  if (arrowsInRouteHeader) {
    return dock ? (
      <RouteHeaderLeadingControls
        dock={dock}
        toggleShown={shown}
        {...(className ? { className } : {})}
        {...(collapsedGapClassName ? { collapsedGapClassName } : {})}
      />
    ) : (
      <SidebarLeadingControls showToggle={shown} {...(className ? { className } : {})} />
    );
  }

  if (!dock) {
    return shown ? <SidebarLeadingControls {...(className ? { className } : {})} /> : null;
  }

  return (
    <CollapsibleToggleBox
      shown={shown}
      {...(collapsedGapClassName ? { collapsedGapClassName } : {})}
      {...(className ? { innerClassName: className } : {})}
    >
      <SidebarLeadingControlsAnchor register={dock.registerAnchor} active={shown} />
    </CollapsibleToggleBox>
  );
}

// Opens along the inline axis in step with the panel's slide (see SidebarHeaderNavigationControls).
function CollapsibleToggleBox({
  shown,
  collapsedGapClassName,
  innerClassName,
  children,
}: {
  shown: boolean;
  collapsedGapClassName?: string;
  innerClassName?: string;
  children: ReactNode;
}) {
  return (
    <div
      aria-hidden
      className={cn(
        "grid shrink-0 transition-[grid-template-columns,margin] motion-reduce:transition-none",
        SIDEBAR_OFFCANVAS_MOTION_CLASS,
        shown ? "grid-cols-[1fr]" : cn("grid-cols-[0fr]", collapsedGapClassName),
      )}
    >
      <div className="min-w-0 overflow-hidden">
        <div className={cn("w-max", innerClassName)}>{children}</div>
      </div>
    </div>
  );
}

/**
 * Route-header cluster under the workspace top bar: the reserved toggle box (open only while
 * the panel is collapsed, as before) followed by the arrows, which the leading header shows
 * whatever the panel state.
 */
function RouteHeaderLeadingControls({
  dock,
  toggleShown,
  className,
  collapsedGapClassName,
}: {
  dock: LeadingControlsDockValue;
  toggleShown: boolean;
  className?: string;
  collapsedGapClassName?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [leadsArrows, setLeadsArrows] = useState(false);
  const { registerArrows } = dock;
  useLayoutEffect(
    () => (ref.current ? registerArrows(ref.current, setLeadsArrows) : undefined),
    [registerArrows],
  );
  // A header that does not lead the arrows behaves exactly like the toggle box alone: the
  // wrapper drops out of layout (`contents`), so the box is the host row's flex item again and
  // its padding and gap-cancelling margin ride the box's own transition.
  return (
    <div
      ref={ref}
      className={leadsArrows ? cn("flex shrink-0 items-center", className) : "contents"}
    >
      <CollapsibleToggleBox
        shown={toggleShown}
        // The end padding keeps the cluster's gap-0.5 before the arrows.
        {...(leadsArrows
          ? { innerClassName: "pe-0.5" }
          : {
              ...(className ? { innerClassName: className } : {}),
              ...(collapsedGapClassName ? { collapsedGapClassName } : {}),
            })}
      >
        <SidebarLeadingControlsAnchor
          register={dock.registerAnchor}
          active={toggleShown}
          showArrows={false}
        />
      </CollapsibleToggleBox>
      {leadsArrows ? <AppNavigationButtons className="ms-0" /> : null}
    </div>
  );
}
