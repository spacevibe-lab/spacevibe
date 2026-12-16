// FILE: namedIcons.tsx
// Purpose: Draw an icon chosen by name: stored project and space icons, settings and rail
//          entries, file types, native menu items, and imperative DOM (composer chips). Names are
//          the keys the app has always stored (the old Central asset names), so existing saved
//          choices keep rendering; each now draws a Lucide glyph, or a brand mark for file types.
// Layer: Icon registry
// Exports: iconForName, NamedIcon, createNamedIconComponent, createNamedIconElement,
//          namedIconSvgMarkup, NAMED_ICON_NAMES

import { createElement, type ReactElement, type SVGProps } from "react";
import {
  LucideAppWindow,
  LucideArchive,
  LucideArrowLeft,
  LucideAudioLines,
  LucideBackpack,
  LucideBan,
  LucideBell,
  LucideBlocks,
  LucideBook,
  LucideBot,
  LucideBox,
  LucideBraces,
  LucideBrain,
  LucideBriefcase,
  LucideBug,
  LucideCalendar1,
  LucideCalendarDays,
  LucideCamera,
  LucideCat,
  LucideChartColumn,
  LucideChartLine,
  LucideChevronDown,
  LucideChevronRight,
  LucideCircle,
  LucideCircleAlert,
  LucideCircleCheck,
  LucideCircleDot,
  LucideCircleX,
  LucideCitrus,
  LucideClock,
  LucideCloud,
  LucideCloudUpload,
  LucideCode,
  LucideCoffee,
  LucideColumns3,
  LucideCommand,
  LucideCopy,
  LucideCpu,
  LucideCreditCard,
  LucideDollarSign,
  LucideDroplet,
  LucideDumbbell,
  LucideEarth,
  LucideEllipsis,
  LucideEye,
  LucideFeather,
  LucideFileArchive,
  LucideFileChartColumn,
  LucideFileImage,
  LucideFileText,
  LucideFlaskConical,
  LucideFlower,
  LucideFolder,
  LucideFolders,
  LucideGamepad2,
  LucideGauge,
  LucideGhost,
  LucideGitBranch,
  LucideGitCompareArrows,
  LucideGitFork,
  LucideGlobe,
  LucideGraduationCap,
  LucideGripVertical,
  LucideHammer,
  LucideHardDrive,
  LucideHeading1,
  LucideHeading2,
  LucideHeading3,
  LucideHeart,
  LucideHeartPulse,
  LucideHome,
  LucideIdCard,
  LucideImage,
  LucideImport,
  LucideInfo,
  LucideKeyRound,
  LucideLayoutGrid,
  LucideKeyboard,
  LucideLanguages,
  LucideLaptop,
  LucideLightbulb,
  LucideListFilter,
  LucideListTodo,
  LucideLoaderCircle,
  LucideLock,
  LucideLockKeyhole,
  LucideMapPin,
  LucideMaximize2,
  LucideMessageSquare,
  LucideMessageSquareText,
  LucideMessagesSquare,
  LucideMinimize2,
  LucideMousePointer,
  LucideMousePointer2,
  LucideNotebook,
  LucideOrbit,
  LucidePalette,
  LucidePanelLeft,
  LucidePause,
  LucidePawPrint,
  LucidePencil,
  LucidePill,
  LucidePin,
  LucidePlane,
  LucidePlay,
  LucidePlug,
  LucidePlus,
  LucidePointer,
  LucidePopcorn,
  LucidePuzzle,
  LucideRadio,
  LucideRewind,
  LucideRocket,
  LucideRotateCw,
  LucideRoute,
  LucideRuler,
  LucideScale,
  LucideScan,
  LucideSchool,
  LucideScrollText,
  LucideServer,
  LucideSettings,
  LucideShield,
  LucideShieldCheck,
  LucideShip,
  LucideShoppingBag,
  LucideSkipForward,
  LucideSpace,
  LucideSquare,
  LucideSquareTerminal,
  LucideStar,
  LucideSummary,
  LucideTable,
  LucideTarget,
  LucideToolbox,
  LucideTrash,
  LucideTrash2,
  LucideTreeDeciduous,
  LucideTrendingUp,
  LucideTrophy,
  LucideUser,
  LucideUsers,
  LucideVideo,
  LucideWorkflow,
  LucideWrench,
  LucideX,
  LucideZap,
} from "lucide-react";
import { NAMED_BRAND_ICONS } from "./brandIcons";
import type { LucideIcon } from "./icons";
import { renderStaticMarkup } from "./renderStaticMarkup";
import { cn } from "./utils";

// Stored name -> glyph. Never remove a key: projects, spaces and settings persist these names.
const NAMED_LUCIDE_ICONS: Readonly<Record<string, LucideIcon>> = {
  agent: LucideBot,
  agents: LucideWorkflow,
  airplane: LucidePlane,
  alpha: LucideFlaskConical,
  archive: LucideArchive,
  "arrow-left": LucideArrowLeft,
  "arrow-rotate-clockwise": LucideRotateCw,
  audio: LucideAudioLines,
  backpack: LucideBackpack,
  backward: LucideRewind,
  bag: LucideShoppingBag,
  bell: LucideBell,
  beta: LucideFlaskConical,
  "black-hole": LucideOrbit,
  block: LucideBan,
  blur: LucideDroplet,
  book: LucideBook,
  "brackets-2": LucideBraces,
  brain: LucideBrain,
  branch: LucideGitBranch,
  "branch-simple": LucideGitBranch,
  bug: LucideBug,
  "building-blocks": LucideBox,
  "calendar-1": LucideCalendar1,
  "calendar-days": LucideCalendarDays,
  "camera-1": LucideCamera,
  card: LucideCreditCard,
  cat: LucideCat,
  "chart-2": LucideChartColumn,
  "chart-3": LucideChartLine,
  "chat-bubbles": LucideMessagesSquare,
  "chevron-down-small": LucideChevronDown,
  "chevron-right": LucideChevronRight,
  "chevron-right-small": LucideChevronRight,
  chip: LucideCpu,
  circle: LucideCircle,
  "circle-check": LucideCircleCheck,
  "circle-info": LucideInfo,
  "circle-placeholder-on": LucideCircleDot,
  "circle-x": LucideCircleX,
  clock: LucideClock,
  cloud: LucideCloud,
  cmd: LucideCommand,
  "cmd-box": LucideCommand,
  code: LucideCode,
  "code-brackets": LucideCode,
  "color-palette": LucidePalette,
  "columns-3-wide": LucideColumns3,
  "computer-use": LucideMousePointer2,
  "connectors-1": LucidePlug,
  console: LucideSquareTerminal,
  "cross-small": LucideX,
  "cup-hot": LucideCoffee,
  cursor: LucideMousePointer,
  dollar: LucideDollarSign,
  "dot-grid-1x3-horizontal": LucideEllipsis,
  "dot-grid-2x3": LucideGripVertical,
  drop: LucideDroplet,
  dumbell: LucideDumbbell,
  earth: LucideEarth,
  education: LucideGraduationCap,
  "exclamation-circle": LucideCircleAlert,
  "expand-45": LucideMaximize2,
  "eye-open": LucideEye,
  feather: LucideFeather,
  "file-chart": LucideFileChartColumn,
  "file-jpg": LucideFileImage,
  "file-pdf": LucideFileText,
  "file-png": LucideFileImage,
  "file-text": LucideFileText,
  "file-zip": LucideFileArchive,
  "filter-2": LucideListFilter,
  "folder-2": LucideFolder,
  folders: LucideFolders,
  fork: LucideGitFork,
  "form-flower": LucideFlower,
  gamecontroller: LucideGamepad2,
  gauge: LucideGauge,
  ghost: LucideGhost,
  globe: LucideGlobe,
  "graduate-cap": LucideGraduationCap,
  growth: LucideTrendingUp,
  h1: LucideHeading1,
  h2: LucideHeading2,
  h3: LucideHeading3,
  hammer: LucideHammer,
  heart: LucideHeart,
  "heart-beat": LucideHeartPulse,
  home: LucideHome,
  "image-alt-text": LucideImage,
  import: LucideImport,
  "info-simple": LucideInfo,
  integrations: LucideBlocks,
  "key-1": LucideKeyRound,
  keyhole: LucideLockKeyhole,
  lab: LucideFlaskConical,
  law: LucideScale,
  "layout-grid": LucideLayoutGrid,
  "layout-sidebar": LucidePanelLeft,
  "light-bulb": LucideLightbulb,
  lightning: LucideZap,
  "loading-circle": LucideLoaderCircle,
  lock: LucideLock,
  "macbook-air": LucideLaptop,
  maintenance: LucideWrench,
  "map-pin": LucideMapPin,
  "medicine-pill": LucidePill,
  "minimize-45": LucideMinimize2,
  notebook: LucideNotebook,
  notes: LucideBell,
  orange: LucideCitrus,
  "page-text": LucideFileText,
  pause: LucidePause,
  pencil: LucidePencil,
  people: LucideUsers,
  "people-id-card": LucideIdCard,
  pets: LucidePawPrint,
  pin: LucidePin,
  plan: LucideRoute,
  play: LucidePlay,
  "plugin-1": LucidePlug,
  "plus-medium": LucidePlus,
  popcorn: LucidePopcorn,
  projects: LucideFolders,
  prompt: LucideMessageSquareText,
  push: LucideCloudUpload,
  puzzle: LucidePuzzle,
  radio: LucideRadio,
  review: LucideGitCompareArrows,
  robot: LucideBot,
  "robot-3": LucideBot,
  rocket: LucideRocket,
  rotate: LucideRotateCw,
  ruler: LucideRuler,
  school: LucideSchool,
  "screen-capture": LucideScan,
  script: LucideScrollText,
  server: LucideServer,
  "settings-gear-1": LucideSettings,
  "settings-gear-4": LucideSettings,
  shield: LucideShield,
  "shield-access": LucideShieldCheck,
  "shield-code": LucideShield,
  ship: LucideShip,
  "shopping-bag-1": LucideShoppingBag,
  shortcut: LucideKeyboard,
  skip: LucideSkipForward,
  space: LucideSpace,
  "square-behind-square-6": LucideCopy,
  star: LucideStar,
  stop: LucideSquare,
  storage: LucideHardDrive,
  "suitcase-work": LucideBriefcase,
  summary: LucideSummary,
  table: LucideTable,
  target: LucideTarget,
  tasks: LucideListTodo,
  thread: LucideMessageSquare,
  threads: LucideMessagesSquare,
  toolbox: LucideToolbox,
  touch: LucidePointer,
  translate: LucideLanguages,
  "trash-can": LucideTrash2,
  "trash-can-simple": LucideTrash,
  tree: LucideTreeDeciduous,
  trophy: LucideTrophy,
  user: LucideUser,
  video: LucideVideo,
  window: LucideAppWindow,
  "window-cursor": LucideAppWindow,
  world: LucideEarth,
  x: LucideX,
};

/** Every name this module can draw. */
export const NAMED_ICON_NAMES: ReadonlyArray<string> = [
  ...Object.keys(NAMED_LUCIDE_ICONS),
  ...Object.keys(NAMED_BRAND_ICONS),
];

/** The glyph for a stored icon name, or undefined when the name is unknown. */
export function iconForName(name: string): LucideIcon | undefined {
  // Defensive: a non-string name (stale HMR module state, or bad data handed through) degrades
  // to "no icon" instead of throwing.
  if (typeof name !== "string") return undefined;
  const key = name.endsWith(".svg") ? name.slice(0, -4) : name;
  return Object.hasOwn(NAMED_LUCIDE_ICONS, key)
    ? NAMED_LUCIDE_ICONS[key]
    : Object.hasOwn(NAMED_BRAND_ICONS, key)
      ? NAMED_BRAND_ICONS[key]
      : undefined;
}

const NAMED_ICON_BASE_CLASS = "inline-block size-4 shrink-0";

export type NamedIconProps = SVGProps<SVGSVGElement> & {
  name: string;
  /** Accessible name; without it the glyph is hidden from assistive tech. */
  label?: string | undefined;
};

/** Draws a stored icon name at 16px by default; renders nothing for an unknown name. */
export function NamedIcon({ name, label, className, ...props }: NamedIconProps) {
  const Icon = iconForName(name);
  if (!Icon) return null;
  return (
    <Icon
      {...props}
      className={cn(NAMED_ICON_BASE_CLASS, className)}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}

/** Adapts a stored icon name to the `ComponentType<{ className?: string }>` icon-prop shape. */
export function createNamedIconComponent(
  name: string,
): (props: { className?: string }) => ReactElement | null {
  function NamedIconGlyph({ className }: { className?: string }) {
    return <NamedIcon name={name} className={className} />;
  }
  NamedIconGlyph.displayName = `NamedIconGlyph(${name})`;
  return NamedIconGlyph;
}

/** The glyph's SVG markup, for native menus and other string consumers. */
export function namedIconSvgMarkup(name: string, className?: string): string | null {
  if (!iconForName(name)) return null;
  return renderStaticMarkup(createElement(NamedIcon, { name, className }));
}

/** Imperative twin of NamedIcon for DOM built by hand (Lexical composer chips, menu fallbacks). */
export function createNamedIconElement(name: string, className?: string): SVGSVGElement | null {
  const markup = namedIconSvgMarkup(name, className);
  if (!markup) return null;
  const template = document.createElement("template");
  template.innerHTML = markup;
  const svg = template.content.firstElementChild;
  return svg instanceof SVGSVGElement ? svg : null;
}
