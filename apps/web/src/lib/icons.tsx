// FILE: icons.tsx
// Purpose: The app's one icon registry. Components import icons from here, never from a library.
// Layer: Icon registry

import { type FC, type SVGProps, useId } from "react";
import {
  LucideALargeSmall,
  LucideAlignCenterHorizontal,
  LucideAlignCenterVertical,
  LucideAlignEndHorizontal,
  LucideAlignEndVertical,
  LucideAlignStartHorizontal,
  LucideAlignStartVertical,
  LucideAppWindow,
  LucideArchive,
  LucideArrowDown,
  LucideArrowDownToLine,
  LucideArrowLeft,
  LucideArrowLeftRight,
  LucideArrowLeftToLine,
  LucideArrowRight,
  LucideArrowRightToLine,
  LucideArrowUp,
  LucideArrowUpDown,
  LucideArrowUpRight,
  LucideArrowUpToLine,
  LucideBell,
  LucideBookOpen,
  LucideBot,
  LucideBotMessageSquare,
  LucideBox,
  LucideBrain,
  LucideBug,
  LucideCalendar,
  LucideCamera,
  LucideChartColumn,
  LucideChartLine,
  LucideChartPie,
  LucideCheck,
  LucideChevronDown,
  LucideChevronLeft,
  LucideChevronRight,
  LucideChevronUp,
  LucideChevronsUpDown,
  LucideCircleAlert,
  LucideCircleArrowUp,
  LucideCircleCheck,
  LucideCircle,
  LucideCircleDashed,
  LucideCircleDot,
  LucideCircleQuestionMark,
  LucideCircleSlash,
  LucideClipboardList,
  LucideClock,
  LucideCloudSync,
  LucideCloudUpload,
  LucideCode,
  LucideCoffee,
  LucideColumns2,
  LucideColumns3,
  LucideComponent,
  LucideCopy,
  LucideCornerDownLeft,
  LucideCornerDownRight,
  LucideCornerLeftUp,
  LucideCornerUpLeft,
  LucideDiff,
  LucideDownload,
  LucideDroplet,
  LucideEllipsis,
  LucideEraser,
  LucideExpand,
  LucideExternalLink,
  LucideEye,
  LucideEyeOff,
  LucideFile,
  LucideFileDiff,
  LucideFileText,
  LucideFlag,
  LucideFlaskConical,
  LucideFolder,
  LucideFolderOpen,
  LucideFolderPlus,
  LucideFolders,
  LucideFrame,
  LucideFunnel,
  LucideGauge,
  LucideGift,
  LucideGitBranch,
  LucideGitCommitHorizontal,
  LucideGitCompareArrows,
  LucideGitMerge,
  LucideGitMergeConflict,
  LucideGitPullRequestArrow,
  LucideGitPullRequestClosed,
  LucideGitPullRequestCreateArrow,
  LucideGitPullRequestDraft,
  LucideGlobe,
  LucideGripVertical,
  LucideHammer,
  LucideHand,
  LucideHistory,
  LucideHouse,
  LucideImage,
  LucideImport,
  LucideInbox,
  LucideInfo,
  LucideKeyRound,
  LucideKeyboard,
  LucideLaptop,
  LucideLayers,
  LucideLayoutDashboard,
  LucideLayoutGrid,
  LucideLayoutGridCircles,
  LucideLetterSpacing,
  LucideLightbulb,
  LucideLineHeight,
  LucideLink,
  LucideList,
  LucideListChecks,
  LucideListFilter,
  LucideListTodo,
  LucideLoaderCircle,
  LucideLock,
  LucideLockOpen,
  LucideMail,
  LucideMaximize,
  LucideMaximize2,
  LucideMessageCircle,
  LucideMessageCircleQuestionMark,
  LucideMessageSquareDashed,
  LucideMessageSquareMore,
  LucideMessageSquarePlus,
  LucideMessageSquareText,
  LucideMessagesSquare,
  LucideMic,
  LucideMinimize,
  LucideMinimize2,
  LucideMinus,
  LucideMonitor,
  LucideMoon,
  LucideMousePointer,
  LucideMousePointer2,
  LucideMousePointerClick,
  LucideMove,
  LucideMoveHorizontal,
  LucideMoveVertical,
  LucideNewspaper,
  LucideOctagonAlert,
  LucidePalette,
  LucidePanelLeft,
  LucidePanelLeftDashed,
  LucidePanelRight,
  LucidePanelRightDashed,
  LucidePanelTopOpen,
  LucidePaperclip,
  LucidePause,
  LucidePenTool,
  LucidePencil,
  LucidePencilLine,
  LucidePilcrow,
  LucidePin,
  LucidePipette,
  LucidePlay,
  LucidePlus,
  LucidePower,
  LucidePresentation,
  LucidePuzzle,
  LucideRectangleHorizontal,
  LucideRedo,
  LucideRedo2,
  LucideRefreshCw,
  LucideRotateCcw,
  LucideRotateCcwSquare,
  LucideRotateCw,
  LucideRotateCwSquare,
  LucideRoute,
  LucideRows3,
  LucideSearch,
  LucideSeparatorHorizontal,
  LucideSeparatorVertical,
  LucideServer,
  LucideSettings,
  LucideShield,
  LucideShrink,
  LucideSlidersHorizontal,
  LucideSmartphone,
  LucideSparkles,
  LucideSplit,
  LucideSquare,
  LucideSquareCheck,
  LucideSquareCode,
  LucideSquareDashed,
  LucideSquarePen,
  LucideSquareRoundCorner,
  LucideSquareSplitHorizontal,
  LucideSquareSplitVertical,
  LucideSquareTerminal,
  LucideSquareTextAlignBottomCenter,
  LucideSquareTextAlignMiddleCenter,
  LucideSquareTextAlignTopCenter,
  LucideStar,
  LucideSun,
  LucideSwatchBook,
  LucideTable,
  LucideTablet,
  LucideTag,
  LucideTarget,
  LucideTextAlignCenter,
  LucideTextAlignEnd,
  LucideTextAlignJustify,
  LucideTextAlignStart,
  LucideTextWrap,
  LucideTrash2,
  LucideTriangleAlert,
  LucideType,
  LucideUndo,
  LucideUndo2,
  LucideUnplug,
  LucideUser,
  LucideUsers,
  LucideWorkflow,
  LucideWrench,
  LucideX,
  LucideZap,
} from "lucide-react";
import { GitHubBrandIcon, McpBrandIcon } from "./brandIcons";
import { cn } from "./utils";

// The registry's icon type. Every glyph here is a Lucide icon (DESIGN.md, The One-Icon-Set Rule);
// brand marks come from lib/brandIcons.tsx. uiTypeRules.test.ts keeps the legacy sets out.
export type LucideIcon = FC<SVGProps<SVGSVGElement>>;

// A Lucide glyph drawn solid: the outline plus a fill in the same colour.
function filled(Icon: LucideIcon): LucideIcon {
  return function FilledIcon(props) {
    return <Icon fill="currentColor" {...props} />;
  };
}

// Some glyphs have always defaulted to 16px; keep that default so call sites that never set a
// size do not grow to Lucide's 24px.
function size16(Icon: LucideIcon): LucideIcon {
  return function Size16Icon({ className, ...props }) {
    return <Icon className={cn("size-4 shrink-0", className)} {...props} />;
  };
}

export const AppsIcon: LucideIcon = LucideLayoutGrid;
// Composer stacked-panel glyphs (subagent strip / workflow run card).
export const BackgroundTrayIcon = size16(LucideArrowDownToLine);
export const ContextCompactionIcon = size16(LucideMinimize2);
export const BackToParentIcon = size16(LucideCornerUpLeft);
export const WorkflowIcon = size16(LucideWorkflow);
export const ComposerSendArrowIcon = size16(LucideArrowUp);
export const SkillCubeIcon = size16(LucideBox);
export const NewThreadIcon = size16(LucideSquarePen);
// Command palette (⌘K) action glyphs.
export const ImportThreadIcon = size16(LucideImport);
export const UsageGaugeIcon = size16(LucideGauge);
export const BugReportIcon = size16(LucideBug);
export const UserIcon = size16(LucideUser);
/** The "+" affordance behind every add/create action (Add project, activity header). */
export const AddPlusIcon = size16(LucidePlus);
/** 2x3 dot grip for drag-to-reorder handles (provider rows, sidebar nav customize). */
export const DragHandleIcon = size16(LucideGripVertical);
export const EraserIcon = size16(LucideEraser);
export const ArrowLeftIcon: LucideIcon = LucideArrowLeft;
export const ArrowRightIcon: LucideIcon = LucideArrowRight;
export const ArrowDownIcon: LucideIcon = LucideArrowDown;
export const ArrowUpIcon: LucideIcon = LucideArrowUp;
export const ArrowUpRightIcon: LucideIcon = LucideArrowUpRight;
export const SortIcon = size16(LucideArrowUpDown);
// Single source for the robot/agent glyph: reasoning rows, agent-task rows, agent mention chips,
// subagent menus and agent-activity headers render this one icon. AGENT_ROBOT_ICON_NAME is its
// stored name, for imperative DOM built through createNamedIconElement.
export const AGENT_ROBOT_ICON_NAME = "robot-3";
export const BotIcon = size16(LucideBot);
export const BookOpenIcon = size16(LucideNewspaper);
export const BugIcon: LucideIcon = LucideBug;
export const CameraIcon: LucideIcon = LucideCamera;
export const CheckIcon: LucideIcon = LucideCheck;
export const ChevronDownIcon: LucideIcon = LucideChevronDown;
export const ChevronLeftIcon: LucideIcon = LucideChevronLeft;
export const ChevronRightIcon: LucideIcon = LucideChevronRight;
export const ChevronUpIcon: LucideIcon = LucideChevronUp;
export const ChevronsUpDownIcon: LucideIcon = LucideChevronsUpDown;
export const CircleAlertIcon: LucideIcon = LucideCircleAlert;
export const OctagonAlertIcon: LucideIcon = LucideOctagonAlert;
export const CircleCheckIcon: LucideIcon = LucideCircleCheck;
export const CircleDashedIcon: LucideIcon = LucideCircleDashed;
export const CircleIcon: LucideIcon = LucideCircle;
// User-input rows: a question-mark circle while the agent waits for an answer, and an up-arrow
// circle once the answer is submitted.
export const CircleQuestionIcon = size16(LucideCircleQuestionMark);
export const ArrowUpCircleIcon = size16(LucideCircleArrowUp);
export const CloudSyncIcon = size16(LucideCloudSync);
export const Columns2Icon: LucideIcon = LucideColumns2;
export const CoffeeIcon: LucideIcon = LucideCoffee;
export const ChangesIcon = size16(LucideFileDiff);
/** The one "Keybindings" glyph: the Help menu row, the feature tour, and (by basename) the
 *  Settings nav entry, so the three always match. */
export const KEYBINDINGS_ICON_NAME = "shortcut";
export const KeyboardIcon = size16(LucideKeyboard);
// COPY_ICON_NAME is the stored name native context menus resolve (lib/namedIcons.tsx).
export const COPY_ICON_NAME = "square-behind-square-6";
export const CopyIcon: LucideIcon = LucideCopy;
export const LightbulbIcon: LucideIcon = LucideLightbulb;
export const LinkIcon = size16(LucideLink);
// Pull request menu glyphs: a text page for "View PR", the GitHub mark for the inline "Open in
// GitHub" button, and a plus bubble for "Add to chat".
export const PageTextIcon = size16(LucideFileText);
export const GitHubMarkIcon = size16(GitHubBrandIcon);
export const ChatBubblePlusIcon = size16(LucideMessageSquarePlus);
export const DiffIcon = size16(LucideDiff);
export const BELL_ICON_NAME = "notes";
export const BellIcon = size16(LucideBell);
export const EllipsisIcon: LucideIcon = LucideEllipsis;
export const EyeIcon: LucideIcon = LucideEye;
export const LayersIcon = size16(LucideLayers);
// Markdown Source/Preview toggle glyphs (raw source = code brackets, rendered preview = open eye).
export const CodeIcon = size16(LucideCode);
export const EYE_OPEN_ICON_NAME = "eye-open";
export const EyeOpenIcon = size16(LucideEye);
export const PaperclipIcon: LucideIcon = LucidePaperclip;
export const ArchiveIcon: LucideIcon = LucideArchive;
export const BrainIcon: LucideIcon = LucideBrain;
export const FileIcon: LucideIcon = LucideFile;
export const FlagIcon: LucideIcon = LucideFlag;
export const FlaskConicalIcon: LucideIcon = LucideFlaskConical;
export const GitCommitIcon = size16(LucideGitCommitHorizontal);
export const GitMergeIcon = size16(LucideGitMerge);
export const PushIcon = size16(LucideCloudUpload);
export const GitHubIcon: LucideIcon = GitHubBrandIcon;
// Issue state glyphs, GitHub's shapes: a ring with a dot (open), a checked ring (closed as
// completed), and a struck ring (closed as not planned).
export const IssueOpenedIcon = size16(LucideCircleDot);
export const IssueClosedIcon = size16(LucideCircleCheck);
export const IssueNotPlannedIcon = size16(LucideCircleSlash);
// Three descending-width lines: the app's one "filter controls" glyph (pull request list
// filters, and anywhere else that opens a filter popover).
export const FilterIcon = size16(LucideListFilter);
// GitHub labels (the code review label filter).
export const TagIcon = size16(LucideTag);
// Two-person glyph for "reviewers"/"people" rows (pull request meta grid).
export const UsersIcon = size16(LucideUsers);
// One globe for the whole app (browser rows, web search, favicon fallback, local servers).
export const GlobeIcon = size16(LucideGlobe);
export const WebSearchIcon: LucideIcon = GlobeIcon;
// Hosts: the machines an account can reach. A rack rather than a laptop: a host is as often a
// VPS as it is someone's desk.
export const ServerIcon = size16(LucideServer);
// Handset glyph for the iOS Simulator dock pane.
export const DeviceMobileIcon = size16(LucideSmartphone);
// Connections device rows: a paired iPad, and any paired computer.
export const DeviceTabletIcon = size16(LucideTablet);
export const DeviceComputerIcon = size16(LucideLaptop);
// Hardware-button glyphs for the simulator's control rail.
export const DeviceHomeIcon = size16(LucideHouse);
export const DeviceShutterIcon = size16(LucideCamera);
// Simulator toolbar: start/stop a screen recording, turn the view, power the device off, and
// let go of it.
export const DeviceRecordIcon = size16(LucideCircleDot);
export const DeviceRecordStopIcon = size16(filled(LucideSquare));
export const DeviceRotateIcon: LucideIcon = LucideRotateCcwSquare;
export const DevicePowerIcon: LucideIcon = LucidePower;
export const DeviceDetachIcon: LucideIcon = LucideUnplug;
export const McpIcon: LucideIcon = McpBrandIcon;
export const PluginIcon = size16(LucidePuzzle);
// Single hammer/build glyph (tool-call rows, codex provider, "build" scripts).
export const HammerIcon = size16(LucideHammer);
export const HistoryIcon: LucideIcon = LucideHistory;
/** Hand a to-do to an agent. */
export const DelegateIcon = size16(LucideBotMessageSquare);
export const CalendarIcon = size16(LucideCalendar);
export const InfoIcon: LucideIcon = LucideInfo;
export const KanbanIcon = size16(LucideColumns3);
/** Take-control affordance for the computer dock pane. */
export const CursorClickIcon = size16(LucideMousePointerClick);
export const ListChecksIcon: LucideIcon = LucideListChecks;
export const ListTodoIcon: LucideIcon = LucideListTodo;
export const Loader2Icon: LucideIcon = LucideLoaderCircle;
export const LoaderCircleIcon: LucideIcon = LucideLoaderCircle;
export const LoaderIcon: LucideIcon = LucideLoaderCircle;
export const MailIcon: LucideIcon = LucideMail;
export const Maximize2: LucideIcon = LucideMaximize;
export const Minimize2: LucideIcon = LucideMinimize;
export const MessageCircleIcon: LucideIcon = LucideMessageCircle;
export const MinusIcon: LucideIcon = LucideMinus;
export const ChatBubbleIcon = size16(LucideMessageSquareText);
// Canonical side-chat glyph: every sidechat surface (right dock pane, environment panel rows,
// tabs) must use this one so the feature reads consistently.
export const MicIcon = size16(LucideMic);
export const PanelLeftIcon = size16(LucidePanelLeft);
export const PanelRightCloseIcon = size16(LucidePanelRight);
export const WindowIcon = size16(LucideAppWindow);
export const LayoutSidebarIcon = size16(LucidePanelLeft);
export const PENCIL_ICON_NAME = "pencil";
export const PencilIcon = size16(LucidePencil);
export const PIN_ICON_NAME = "pin";
export const PinIcon = size16(LucidePin);
// Solid pin: used wherever a pin reflects "pinned" status (project + thread rows and their
// hover cards) rather than a neutral action.
export const PinFilledIcon = size16(filled(LucidePin));
export const PauseIcon = size16(filled(LucidePause));
export const PlayIcon = size16(filled(LucidePlay));
// Outline transport glyphs for surfaces that read as a row of neutral actions rather than
// playback state, e.g. the composer goal strip.
export const PauseOutlineIcon = size16(LucidePause);
export const PlayOutlineIcon = size16(LucidePlay);
export const TrashCanIcon = size16(LucideTrash2);
// Persistent thread goal ("Pursuing goal" strip, /goal surfaces).
export const GoalIcon = size16(LucideTarget);
export const Plus: LucideIcon = LucidePlus;
export const PlusIcon: LucideIcon = LucidePlus;
export const RefreshCwIcon: LucideIcon = LucideRefreshCw;
export const RotateCcwIcon: LucideIcon = LucideRotateCcw;
export const Rows3Icon: LucideIcon = LucideRows3;
export const SearchIcon = size16(LucideSearch);
// Single source for the settings gear, so gears stay identical across the chrome.
export const SettingsIcon = size16(LucideSettings);
export const StarIcon: LucideIcon = LucideStar;
export const StarFilledIcon = filled(LucideStar);
export const SunIcon: LucideIcon = LucideSun;
export const MoonIcon: LucideIcon = LucideMoon;
export const DeviceLaptopIcon: LucideIcon = LucideLaptop;
export const MonitorIcon: LucideIcon = LucideMonitor;
export const StopIcon = size16(filled(LucideSquare));
export const StopFilledIcon = StopIcon;
export const SquareSplitHorizontal: LucideIcon = LucideSquareSplitHorizontal;
export const SquareSplitVertical: LucideIcon = LucideSquareSplitVertical;
// Dashed chat bubble: the temporary thread marker shown on the composer toggle and beside
// temporary threads in the sidebar.
export const TemporaryThreadIcon: LucideIcon = ({ className, ...props }) => (
  <LucideMessageSquareDashed className={cn("size-3.5 shrink-0", className)} {...props} />
);
export const TextWrapIcon: LucideIcon = LucideTextWrap;
export const Trash2: LucideIcon = LucideTrash2;
export const TriangleAlertIcon: LucideIcon = LucideTriangleAlert;
export const Undo2Icon: LucideIcon = LucideUndo2;
// Single source for every "reset / restore default / revert" affordance (settings row resets,
// Restore defaults, effort-slider reset, space reset, file revert).
export const ResetIcon = size16(LucideRotateCcw);
export const Redo2Icon: LucideIcon = LucideRedo2;
export const XIcon: LucideIcon = LucideX;
export const ZapIcon: LucideIcon = LucideZap;
// Single source for the fast-mode glyph. Every fast-mode affordance (composer trait badges, the
// effort-header toggle, the /fast command) renders this one solid lightning bolt.
export const FastModeIcon = size16(filled(LucideZap));
// Outline twin of FastModeIcon for the inactive toggle state.
export const FastModeOutlineIcon = size16(LucideZap);

// Lucide's zap outline, drawn twice by UltrafastModeIcon.
const ZAP_PATH =
  "M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z";
// Two 14px bolts on a 18×16 box: the front one at the left edge, the rear one 4px right of it.
const boltAt = (x: number) => `translate(${x} 1) scale(${14 / 24})`;

export function UltrafastModeIcon(props: { className?: string | undefined }) {
  const maskId = useId();
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 18 16"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("h-4 w-[1.125rem] shrink-0", props.className)}
    >
      {/* Cut a shifted copy of the front bolt out of the rear one, leaving a clear gap. */}
      <mask id={maskId} maskUnits="userSpaceOnUse" x={0} y={0} width={18} height={16}>
        <rect width={18} height={16} fill="white" stroke="none" />
        <path d={ZAP_PATH} transform={boltAt(1.6)} fill="black" stroke="black" />
      </mask>
      <g mask={`url(#${maskId})`}>
        <path d={ZAP_PATH} transform={boltAt(4)} />
      </g>
      <path d={ZAP_PATH} transform={boltAt(0)} />
    </svg>
  );
}

// Sidebar and panel toggles, expand/collapse, top-bar add, handoff, Hubs, the rail's update
// button, the one closed / one open folder every project and path row shares, add-folder, the
// stacked-folders glyph used as the single representation of a file tree / explorer surface,
// Home, Inbox, Code review, Tasks, Worktrees, Editor view, Computer use, the one terminal glyph,
// open-outside-the-app, and the schedule clock that doubles as the automation glyph.
export const ThinkingIcon: LucideIcon = LucideBrain;
export const WorkingIcon: LucideIcon = LucideHammer;
export const ActivityLoadingIcon: LucideIcon = LucideLoaderCircle;
export const MessageDeliveryCheckIcon: LucideIcon = LucideMessageSquareText;
export const WorkDetailsIcon: LucideIcon = LucideBookOpen;
export const TasksIcon: LucideIcon = LucideListTodo;
export const HandoffIcon: LucideIcon = LucideArrowLeftRight;
export const CheckboxCheckedIcon: LucideIcon = LucideSquareCheck;
export const ComputerUseIcon: LucideIcon = LucideMousePointer2;
export const ClockIcon: LucideIcon = LucideClock;
/** Workspace redesign thread status glyphs (D21): one shape per state. */
export const PendingApprovalStatusIcon: LucideIcon = LucideShield;
export const AwaitingInputStatusIcon: LucideIcon = LucideMessageCircleQuestionMark;
export const PlanReadyStatusIcon: LucideIcon = LucideClipboardList;
export const PanelCollapseIcon: LucideIcon = LucideShrink;
export const HubIcon: LucideIcon = LucideLayoutGridCircles;
export const UpdateDownloadIcon: LucideIcon = LucideDownload;
export const DownloadIcon: LucideIcon = LucideDownload;
export const PanelExpandIcon: LucideIcon = LucideExpand;
export const ClearReadIcon: LucideIcon = LucideEraser;
export const FolderOpenIcon: LucideIcon = LucideFolderOpen;
export const FolderAddIcon: LucideIcon = LucideFolderPlus;
export const FolderIcon: LucideIcon = LucideFolder;
export const BookIcon: LucideIcon = LucideBookOpen;
// Transcript file reads (rows and collapsed read groups) wear the page.
export const FileReadIcon: LucideIcon = LucideFileText;
// A transcript tool-call group that mixes kinds.
export const ToolGroupMixedIcon: LucideIcon = LucideLayers;
// Generic (dynamic) tool-call rows in the transcript.
export const ToolCallIcon: LucideIcon = LucideWrench;
export const GiftIcon: LucideIcon = LucideGift;
export const FeedbackIcon: LucideIcon = LucideMessageSquareMore;
export const CustomizeIcon: LucideIcon = LucideSlidersHorizontal;
export const FoldersIcon: LucideIcon = LucideFolders;
export const GitMergeConflictIcon: LucideIcon = LucideGitMergeConflict;
export const GitPullRequestIcon: LucideIcon = LucideGitPullRequestArrow;
export const GitPullRequestClosedIcon: LucideIcon = LucideGitPullRequestClosed;
export const CreatePullRequestIcon: LucideIcon = LucideGitPullRequestCreateArrow;
export const GitPullRequestDraftIcon: LucideIcon = LucideGitPullRequestDraft;
// Forking a thread reuses the branch glyph, so fork and branch share one visual.
export const GitBranchIcon: LucideIcon = LucideGitBranch;
export const GitForkIcon: LucideIcon = LucideGitBranch;
export const SidechatIcon: LucideIcon = LucideMessagesSquare;
export const EditorViewIcon: LucideIcon = LucideSquareCode;
export const CodeReviewIcon: LucideIcon = LucideGitCompareArrows;
export const HomeIcon: LucideIcon = LucideHouse;
export const InboxIcon: LucideIcon = LucideInbox;
export const Camera01Icon: LucideIcon = LucideCamera;
export const SteerIcon: LucideIcon = LucideCornerDownRight;
export const CornerLeftUpIcon: LucideIcon = LucideCornerLeftUp;
// Agent-created child threads nested under their creator.
export const ChildThreadsIcon: LucideIcon = LucideCornerDownRight;
export const Key01Icon: LucideIcon = LucideKeyRound;
export const MoreHorizontalIcon: LucideIcon = LucideEllipsis;
export const ExternalLinkIcon: LucideIcon = LucideExternalLink;
// Sidebar and right-dock toggles: the dashed panel while it is closed, the solid one while open.
export const LayoutAlignLeftIcon: LucideIcon = LucidePanelLeftDashed;
export const LayoutAlignRightIcon: LucideIcon = LucidePanelRightDashed;
export const LayoutLeftIcon: LucideIcon = LucidePanelLeft;
export const LayoutRightIcon: LucideIcon = LucidePanelRight;
export const PanelTopOpenIcon: LucideIcon = LucidePanelTopOpen;
export const PlusSignIcon: LucideIcon = LucidePlus;
export const CheckboxUncheckedIcon: LucideIcon = LucideSquare;
export const WorktreeIcon: LucideIcon = LucideSplit;
export const TerminalIcon: LucideIcon = LucideSquareTerminal;
// Merged pull requests (the PR-state glyph); merge *actions* keep GitMergeIcon.
export const GitMergedSimpleIcon: LucideIcon = LucideGitMerge;

// The design canvas: its glyph wherever the canvas is named (rail, sidebar, chat header, dock
// tab, library, chat cards), the toolbar's tools, the layers panel's rows and flags, the
// inspector's field labels and actions, comments, the library's views, and the page icons.
export const CanvasIcon: LucideIcon = LucidePalette;
export const CursorIcon: LucideIcon = LucideMousePointer;
export const HandIcon: LucideIcon = LucideHand;
export const FrameToolIcon: LucideIcon = LucideFrame;
export const RectangleIcon: LucideIcon = LucideRectangleHorizontal;
export const TextToolIcon: LucideIcon = LucideType;
export const ImageIcon: LucideIcon = LucideImage;
export const CommentIcon: LucideIcon = LucideMessageSquareText;
export const UndoIcon: LucideIcon = LucideUndo;
export const RedoIcon: LucideIcon = LucideRedo;
// Inline SVG layers and the Vector page icon.
export const VectorIcon: LucideIcon = LucidePenTool;
export const VisibleIcon: LucideIcon = LucideEye;
export const HiddenIcon: LucideIcon = LucideEyeOff;
export const LockIcon: LucideIcon = LucideLock;
export const UnlockIcon: LucideIcon = LucideLockOpen;
export const ResizeToFitIcon: LucideIcon = LucideShrink;
export const ResizeToFillIcon: LucideIcon = LucideExpand;
export const AlignLeftIcon: LucideIcon = LucideAlignStartVertical;
export const AlignHorizontalCenterIcon: LucideIcon = LucideAlignCenterVertical;
export const AlignRightIcon: LucideIcon = LucideAlignEndVertical;
export const AlignTopIcon: LucideIcon = LucideAlignStartHorizontal;
export const AlignVerticalCenterIcon: LucideIcon = LucideAlignCenterHorizontal;
export const AlignBottomIcon: LucideIcon = LucideAlignEndHorizontal;
export const RotationIcon: LucideIcon = LucideRotateCw;
export const Rotate90Icon: LucideIcon = LucideRotateCwSquare;
export const FlexRowIcon: LucideIcon = LucideArrowRight;
export const FlexColumnIcon: LucideIcon = LucideArrowDown;
export const UnderlineOffsetIcon: LucideIcon = LucideArrowDown;
export const FlexWrapIcon: LucideIcon = LucideCornerDownLeft;
export const GapHorizontalIcon: LucideIcon = LucideSeparatorVertical;
export const GapVerticalIcon: LucideIcon = LucideSeparatorHorizontal;
export const PaddingHorizontalIcon: LucideIcon = LucideMoveHorizontal;
// The cursor while a number field's label is dragged to scrub its value.
export const ScrubCursorIcon: LucideIcon = LucideMoveHorizontal;
export const PaddingVerticalIcon: LucideIcon = LucideMoveVertical;
export const PaddingLeftIcon: LucideIcon = LucideArrowLeftToLine;
export const PaddingTopIcon: LucideIcon = LucideArrowUpToLine;
export const PaddingRightIcon: LucideIcon = LucideArrowRightToLine;
export const PaddingBottomIcon: LucideIcon = LucideArrowDownToLine;
// Per-side padding, shadow spread and outline offset.
export const AllSidesIcon: LucideIcon = LucideMove;
export const CornerRadiusIcon: LucideIcon = LucideSquareRoundCorner;
export const IndividualCornersIcon: LucideIcon = LucideSquareDashed;
export const StrokeWidthIcon: LucideIcon = LucideMinus;
export const FontSizeIcon: LucideIcon = LucideALargeSmall;
export const LineHeightIcon: LucideIcon = LucideLineHeight;
export const LetterSpacingIcon: LucideIcon = LucideLetterSpacing;
export const TextAlignLeftIcon: LucideIcon = LucideTextAlignStart;
export const TextAlignCenterIcon: LucideIcon = LucideTextAlignCenter;
export const TextAlignRightIcon: LucideIcon = LucideTextAlignEnd;
export const TextAlignJustifyIcon: LucideIcon = LucideTextAlignJustify;
export const TextAlignTopIcon: LucideIcon = LucideSquareTextAlignTopCenter;
export const TextAlignMiddleIcon: LucideIcon = LucideSquareTextAlignMiddleCenter;
export const TextAlignBottomIcon: LucideIcon = LucideSquareTextAlignBottomCenter;
export const TextFormattingIcon: LucideIcon = LucidePilcrow;
export const BlurIcon: LucideIcon = LucideDroplet;
export const EyedropperIcon: LucideIcon = LucidePipette;
export const Cancel01Icon: LucideIcon = LucideX;
export const Copy01Icon: LucideIcon = LucideCopy;
export const Tick02Icon: LucideIcon = LucideCheck;
export const ResolveIcon: LucideIcon = LucideCircleCheck;
// Restore a turn's changes, reopen a resolved comment.
export const RestoreIcon: LucideIcon = LucideUndo2;
export const MinusSignIcon: LucideIcon = LucideMinus;
export const DragDropVerticalIcon: LucideIcon = LucideGripVertical;
export const FavoriteIcon: LucideIcon = LucideStar;
export const SendIcon: LucideIcon = LucideArrowUp;
export const BackIcon: LucideIcon = LucideArrowLeft;
export const FunnelIcon: LucideIcon = LucideFunnel;
export const PersonIcon: LucideIcon = LucideUser;
export const AgentBotIcon: LucideIcon = LucideBot;
export const GridViewIcon: LucideIcon = LucideLayoutGrid;
export const ListViewIcon: LucideIcon = LucideList;
export const PencilLineIcon: LucideIcon = LucidePencilLine;
export const TableIcon: LucideIcon = LucideTable;
export const SlidesIcon: LucideIcon = LucidePresentation;
export const PlanIcon: LucideIcon = LucideRoute;
export const SwatchIcon: LucideIcon = LucideSwatchBook;
export const BarChartIcon: LucideIcon = LucideChartColumn;
export const LineChartIcon: LucideIcon = LucideChartLine;
export const PieChartIcon: LucideIcon = LucideChartPie;
export const PhoneIcon: LucideIcon = LucideSmartphone;
export const DashboardIcon: LucideIcon = LucideLayoutDashboard;
export const ComponentsIcon: LucideIcon = LucideComponent;
export const SparklesIcon: LucideIcon = LucideSparkles;
export const ArchiveBoxIcon: LucideIcon = LucideArchive;
export const PageIcon: LucideIcon = LucideFileText;
// Attached files and pasted-text cards in the composer and transcript.
export const AttachedFileIcon: LucideIcon = LucideFileText;
export const DeleteIcon: LucideIcon = LucideTrash2;
export const RenameIcon: LucideIcon = LucidePencil;
// Open the docked canvas at full size, and back to the chat's pane: diagonal arrows, unlike the
// dock's own maximize (PanelExpandIcon).
export const OpenFullSizeIcon: LucideIcon = LucideMaximize2;
export const CollapseToPaneIcon: LucideIcon = LucideMinimize2;
