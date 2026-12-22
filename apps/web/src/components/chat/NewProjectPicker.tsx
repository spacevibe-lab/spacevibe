// FILE: NewProjectPicker.tsx
// Purpose: The "Work in a project" picker of the new-thread page. One field takes a search, a
//          pasted path or owner/repo; picking a folder that is not a project yet waits on the
//          draft until the first send. With another computer chosen, a pick creates (or clones)
//          the project on that computer at once.
// Layer: Chat / empty-state entrypoint

import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import type { FilesystemBrowseEntry, ProjectId, SpaceId } from "@spacevibe/contracts";
import { normalizeProjectDirectoryName } from "@spacevibe/shared/projectDirectoryName";

import { useTranslation } from "~/i18n";
import {
  CheckIcon,
  ChevronDownIcon,
  DeviceComputerIcon,
  FolderAddIcon,
  FolderIcon,
  FolderOpenIcon,
  GitHubMarkIcon,
  PlusIcon,
  SearchIcon,
  XIcon,
} from "~/lib/icons";
import { formatRelativeTimeAgo } from "~/lib/relativeTime";
import { describeErrorMessage } from "@spacevibe/shared/errorMessages";
import { useMountedThroughDisclosure } from "~/hooks/useMountedThroughDisclosure";
import { useRemoteProjectCreation } from "~/hooks/useRemoteProjectCreation";
import { ComputerPicker } from "../hosts/ComputerPicker";
import { readExecutionContext } from "~/lib/hosts/executionContext";
import { delegateAddProjectToHost, readWorkspaceFrame } from "~/lib/hosts/workspaceFrame";
import { useGitHubProvisioningAvailable } from "~/lib/githubProvisioningCapability";
import {
  PENDING_CLONE_CANCELLING_MESSAGE,
  PENDING_PICK_LOCKED_REASON,
} from "~/lib/pendingDraftProject";
import {
  buildPendingClone,
  defaultCloneDirectoryName,
  folderPickerDetailKey,
  resolveTypedFolderRows,
  type ProjectSuggestion,
} from "~/lib/newProjectPicker";
import { pinActionLabel, PinStatusIcon } from "~/lib/pin";
import type { ProjectAppearance } from "~/lib/projectAppearance";
import { changeProjectPin } from "~/lib/projectPin";
import { parseGitHubRepositoryInput } from "@spacevibe/shared/githubRepository";
import {
  expandProjectHomePath,
  folderBrowseInput,
  getBrowseDirectoryPath,
  hasTrailingPathSeparator,
  isFilesystemBrowseQuery,
  preferredPathSeparator,
} from "~/lib/projectPaths";
import { cn, getNavigatorPlatform } from "~/lib/utils";
import type { DraftPendingProject } from "../../composerDraftDomain";
import { readNativeApi } from "../../nativeApi";
import { usePinnedProjectsStore } from "../../pinnedProjectsStore";
import { useStore } from "../../store";
import { useWorkspacePathsStore } from "../../workspacePathsStore";
import { abbreviateHomePath } from "../sidebarHoverCardAnchors";
import { ProjectSidebarIcon } from "../ProjectSidebarIcon";
import {
  derivePinnedProjectIdsForSidebar,
  describeAddProjectError,
  orderPinnedProjectsForSidebar,
} from "../Sidebar.logic";
import { Button } from "../ui/button";
import { IconButton } from "../ui/icon-button";
import { ShortcutKbd } from "../ui/kbd";
import { Popover, PopoverPopup, PopoverTrigger } from "../ui/popover";
import { PickerTriggerButton } from "./PickerTriggerButton";
import { COMPOSER_TILE_LABEL_CLASS_NAME, COMPOSER_TILE_NAME_CLASS_NAME } from "./composerTiles";

/** Marks the surface a dropped folder lands on: the open picker. Its value names the owner. */
export const FOLDER_DROP_ZONE_ATTRIBUTE = "data-folder-drop-zone";

/** Whether `target` is inside the folder drop zone that `zoneId` owns (not another pane's). */
export function isInFolderDropZone(target: EventTarget | null, zoneId: string): boolean {
  if (!(target instanceof Element)) return false;
  return (
    target.closest(`[${FOLDER_DROP_ZONE_ATTRIBUTE}]`)?.getAttribute(FOLDER_DROP_ZONE_ATTRIBUTE) ===
    zoneId
  );
}
const MAX_FOLDER_ROWS = 8;
function noop(): void {}
const NO_SUGGESTIONS: readonly ProjectSuggestion[] = [];
const BROWSE_DEBOUNCE_MS = 120;

export interface NewProjectPickerProps {
  align?: "start" | "center" | "end";
  side?: "top" | "bottom";
  selectionMode?: "workspace-root" | "project";
  showResetToHome?: boolean;
  selectedProjectId?: ProjectId | null;
  selectedWorkspaceRoot?: string | null;
  onSelectProject?: ((projectId: ProjectId) => void | Promise<void>) | undefined;
  onSelectWorkspaceRoot?: ((workspaceRoot: string) => void) | undefined;
  /** A folder picked by path: becomes the draft's pending project, or selects the project it is. */
  onCreateProjectFromPath?: ((workspaceRoot: string) => void | Promise<void>) | undefined;
  onResetToHome?: (() => void | Promise<void>) | undefined;
  /**
   * What the draft picked that is not a project yet. The pending-project props go together; a
   * picker mounted without them (a Group's container chat) offers projects and folders only.
   */
  pendingProject?: DraftPendingProject | null;
  onPickPendingProject?: ((pending: DraftPendingProject) => void) | undefined;
  onClearPendingProject?: (() => void) | undefined;
  /** "Add without a chat": creates the pending project at once. */
  onAddPendingWithoutChat?: (() => Promise<void>) | undefined;
  /** The running clone's progress line; null when nothing is cloning. */
  cloneProgress?: string | null;
  /** Cancels the running clone; the message and the pick stay. */
  onCancelClone?: (() => void) | undefined;
  /** Folders from the agents' history that are not projects yet. */
  suggestions?: readonly ProjectSuggestion[] | undefined;
  /** The Space a picked folder's project is filed in (null is Void); read when the folder is picked. */
  resolveSpaceId?: (() => SpaceId | null) | undefined;
  /** The computer an entry point asked the picker to start on; `id` changes with each request. */
  requestedComputer?: { readonly id: number; readonly computerId?: string | undefined } | null;
  /** A folder is being dragged over a drop zone: the field takes the drop highlight. */
  folderDropActive?: boolean | undefined;
  /** Names this picker's drop zone, so each pane's drop listener sees only its own picker. */
  folderDropZoneId?: string | undefined;
  /**
   * The composer dock the list and the picked folder's row open in (the new-thread page). Null
   * until the dock mounts; left out, the list opens as a popup under the trigger.
   */
  dockSlot?: HTMLElement | null | undefined;
  /** Controlled open state, so the suggestion list can hide while the picker is open. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

type PickerRow =
  | {
      kind: "project";
      key: string;
      projectId: ProjectId;
      cwd: string;
      label: string;
      appearance: ProjectAppearance | null;
      isPinned?: boolean | undefined;
    }
  | {
      kind: "folder";
      key: string;
      path: string;
      name: string;
      parentDisplay: string | null;
      completable: boolean;
      /** A folder from the agents' history: who worked in it and when. */
      history: { agentLabel: string; lastActiveAt: string } | null;
    }
  | {
      kind: "github";
      key: string;
      pending: DraftPendingProject | null;
      repository: string;
      /** Why the row cannot be used right now. */
      disabledReason: string | null;
    }
  | { kind: "changeClone"; key: string }
  | { kind: "cloneName"; key: string; repository: string; name: string }
  | { kind: "useTyped"; key: string; path: string; display: string }
  | { kind: "create"; key: string; path: string; parentDisplay: string }
  | { kind: "chooseFolder"; key: string; disabledReason: string | null }
  | { kind: "addWithoutChat"; key: string }
  | { kind: "reset"; key: string };

/** Rows that cannot be picked while a project is being added (`createLocked`) or cloned here. */
function isRowLocked(row: PickerRow, createLocked: boolean, localCloneRunning: boolean): boolean {
  return (
    (createLocked && isCreateRow(row)) ||
    (localCloneRunning && (isCreateRow(row) || row.kind === "project"))
  );
}

function isCreateRow(row: PickerRow): boolean {
  return (
    row.kind === "folder" ||
    row.kind === "github" ||
    row.kind === "useTyped" ||
    row.kind === "create" ||
    row.kind === "chooseFolder"
  );
}

function describeAddProjectFailure(error: unknown, fallback: string): string {
  const message = describeErrorMessage(error, fallback);
  const meaning = describeAddProjectError(message);
  return meaning ? `${message} ${meaning}` : message;
}

function hasEdgeWhitespace(path: string): boolean {
  return path !== path.trim();
}

function basename(path: string): string {
  return path.split(/[\\/]/).findLast((segment) => segment.length > 0) ?? path;
}

function trimTrailingSeparators(path: string): string {
  return path.length > 1 ? path.replace(/[\\/]+$/, "") : path;
}

function hasNativeFolderPicker(): boolean {
  return typeof window !== "undefined" && Boolean(window.desktopBridge?.pickFolder);
}

// Rows sit in a height-capped flex column that scrolls; `shrink-0` keeps them at 28px there
// instead of letting flexbox squash them to one line of text when the list is long.
const ROW_CLASS_NAME =
  "flex h-7 w-full shrink-0 min-w-0 items-center gap-2 rounded-lg px-2 text-left text-ui text-[var(--color-text-foreground)] transition-colors disabled:cursor-not-allowed disabled:opacity-64";
const ROW_LIT_CLASS_NAME = "bg-[var(--color-background-elevated-secondary)]";
const ROW_ICON_CLASS_NAME = "size-3.5 shrink-0 text-muted-foreground";
const GROUP_LABEL_CLASS_NAME = "shrink-0 px-2 pt-2 pb-1 text-ui-xs text-muted-foreground";
const ROW_DETAIL_CLASS_NAME = "ml-auto min-w-0 shrink truncate text-ui-sm text-muted-foreground";

export const NewProjectPicker = memo(function NewProjectPicker(props: NewProjectPickerProps) {
  const { t } = useTranslation();
  const {
    pendingProject = null,
    onPickPendingProject,
    onClearPendingProject,
    onAddPendingWithoutChat,
    onCreateProjectFromPath,
    onSelectProject,
    onSelectWorkspaceRoot,
    onResetToHome,
  } = props;
  const isProjectSelectionMode = (props.selectionMode ?? "workspace-root") === "project";
  const projects = useStore((state) => state.projects);
  const homeDir = useWorkspacePathsStore((state) => state.homeDir);
  const [openState, setOpenState] = useState(false);
  const open = props.open ?? openState;
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [litIndex, setLitIndex] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cloneParent, setCloneParent] = useState<string | null>(null);
  // The folder name the user typed for a clone, kept only for the repository it was typed for.
  const [cloneNameState, setCloneNameState] = useState<{
    repository: string;
    name: string;
  } | null>(null);
  const [editingCloneName, setEditingCloneName] = useState(false);
  const [cloneNameDraft, setCloneNameDraft] = useState("");
  // null is this computer; anything else creates and clones on that computer at once.
  const [computerId, setComputerId] = useState<string | null>(null);
  const remoteCreation = useRemoteProjectCreation(computerId);
  const remote = remoteCreation.remote;
  const requestedComputerRequestId = props.requestedComputer?.id ?? null;
  const requestedComputerId = props.requestedComputer?.computerId ?? null;
  // A request sets the computer once: a remount or a rerender never moves it back.
  const appliedRequestIdRef = useRef<number | null>(null);
  useEffect(() => {
    if (
      requestedComputerRequestId === null ||
      appliedRequestIdRef.current === requestedComputerRequestId
    )
      return;
    appliedRequestIdRef.current = requestedComputerRequestId;
    if (requestedComputerId !== null) setComputerId(requestedComputerId);
  }, [requestedComputerId, requestedComputerRequestId]);
  // The picker can be gone while a clone it started still runs; its answers then go nowhere.
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  // Arrow keys (or the pointer) light a row on another computer; until then Enter does nothing, so
  // a stray Enter never creates a project on a computer the user has not looked at.
  const [litTouched, setLitTouched] = useState(false);
  const inFrame = readWorkspaceFrame() !== undefined;
  const [browse, setBrowse] = useState<{
    query: string;
    parentPath: string | null;
    entries: readonly FilesystemBrowseEntry[];
  } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // The popup hands focus back to its trigger on close; the dock does the same.
  const dockPanelRef = useRef<HTMLDivElement | null>(null);
  const dockTriggerRef = useRef<HTMLDivElement | null>(null);
  const restoreFocusRef = useRef(false);

  const setOpen = useCallback(
    (next: boolean) => {
      if (!next) {
        restoreFocusRef.current = Boolean(dockPanelRef.current?.contains(document.activeElement));
      }
      setOpenState(next);
      props.onOpenChange?.(next);
      if (!next) {
        setQuery("");
        setLitIndex(0);
        setErrorMessage(null);
        setCloneParent(null);
        setEditingCloneName(false);
        setBrowse(null);
        setLitTouched(false);
        // The next time the picker opens it starts on this computer, unless a request says not.
        setComputerId(null);
      }
    },
    [props],
  );

  const projectRows = useMemo(
    () =>
      projects
        .filter((project) => project.kind === "project")
        .map((project): Extract<PickerRow, { kind: "project" }> => {
          const folderName = basename(project.cwd) || project.folderName || project.name;
          return {
            kind: "project",
            key: `project:${project.id}`,
            projectId: project.id,
            cwd: project.cwd,
            label: project.localName?.trim() || folderName,
            appearance: project.appearance ?? null,
            isPinned: project.isPinned,
          };
        }),
    [projects],
  );

  const inDock = props.dockSlot !== undefined;
  // The dock list leads with pinned projects, the same pins the sidebar shows.
  const persistedPinnedIds = usePinnedProjectsStore((state) => state.pinnedProjectIds);
  const pendingPinsRef = useRef(new Map<ProjectId, boolean>());
  // What was just asked for, kept until the store agrees, so an unpin never flips back.
  const [optimisticPins, setOptimisticPins] = useState<ReadonlyMap<ProjectId, boolean>>(
    () => new Map(),
  );
  const { orderedProjectRows, pinnedIds } = useMemo(() => {
    const ids = derivePinnedProjectIdsForSidebar({
      projects: projectRows.map((row) => ({ id: row.projectId, isPinned: row.isPinned === true })),
      persistedPinnedProjectIds: persistedPinnedIds,
      optimisticPinnedStateByProjectId: optimisticPins,
    });
    const ordered = orderPinnedProjectsForSidebar(
      projectRows.map((row) => ({ id: row.projectId, row })),
      ids,
    ).map((entry) => entry.row);
    return { orderedProjectRows: inDock ? ordered : projectRows, pinnedIds: new Set(ids) };
  }, [inDock, optimisticPins, persistedPinnedIds, projectRows]);

  const forgetOptimisticPin = useCallback((projectId: ProjectId) => {
    setOptimisticPins((current) => {
      const next = new Map(current);
      return next.delete(projectId) ? next : current;
    });
  }, []);
  useEffect(() => {
    for (const row of projectRows) {
      if (optimisticPins.get(row.projectId) === (row.isPinned === true)) {
        forgetOptimisticPin(row.projectId);
      }
    }
  }, [forgetOptimisticPin, optimisticPins, projectRows]);

  const togglePin = useCallback(
    (projectId: ProjectId, isPinned: boolean) => {
      if (pendingPinsRef.current.has(projectId)) return;
      setErrorMessage(null);
      setOptimisticPins((current) => new Map(current).set(projectId, isPinned));
      void changeProjectPin(projectId, isPinned, pendingPinsRef.current).catch((error: unknown) => {
        forgetOptimisticPin(projectId);
        setErrorMessage(
          describeErrorMessage(
            error,
            isPinned
              ? t("workspace:toast_unableToPinProject")
              : t("workspace:toast_unableToUnpinProject"),
          ),
        );
      });
    },
    [forgetOptimisticPin, t],
  );

  const pendingEnabled = Boolean(
    onPickPendingProject && onAddPendingWithoutChat && onClearPendingProject,
  );
  const trimmedQuery = deferredQuery.trim();
  // On another computer an empty field lists that computer's home folder.
  const implicitRemoteBrowse = remote && trimmedQuery.length === 0;
  const browseQuery = implicitRemoteBrowse ? "~/" : trimmedQuery;
  const pathQuery = browseQuery.length > 0 && isFilesystemBrowseQuery(browseQuery);
  const localGithubAvailable = useGitHubProvisioningAvailable();
  const githubAvailable = remote ? remoteCreation.githubAvailable : localGithubAvailable;
  // Another computer's folders are not abbreviated against this computer's home folder.
  const displayHome = remote ? null : homeDir;
  // Never a literal "~" on this computer: without a home folder the clone waits for a parent the
  // user picks. Another computer expands "~/" itself.
  const effectiveCloneParent = cloneParent ?? (remote ? "~/" : homeDir);
  const typedRepository = useMemo(
    () => (pathQuery || !pendingEnabled ? null : parseGitHubRepositoryInput(trimmedQuery)),
    [pathQuery, pendingEnabled, trimmedQuery],
  );
  const cloneNameOverride =
    typedRepository && cloneNameState?.repository === typedRepository ? cloneNameState.name : null;
  const cloneCandidate = useMemo(
    () =>
      pathQuery || !effectiveCloneParent
        ? null
        : buildPendingClone(trimmedQuery, effectiveCloneParent, cloneNameOverride),
    [cloneNameOverride, effectiveCloneParent, pathQuery, trimmedQuery],
  );

  // Typing a path lists the matching folders live.
  useEffect(() => {
    if (!open || !pathQuery) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      const api = readNativeApi();
      const browseFolders = remote
        ? remoteCreation.browseFolders
        : api?.filesystem
          ? (input: ReturnType<typeof folderBrowseInput>) => api.filesystem.browse(input)
          : undefined;
      if (!browseFolders) {
        // Nothing lists folders here; the typed path is offered as it is and the server decides.
        setBrowse({ query: browseQuery, parentPath: null, entries: [] });
        return;
      }
      void browseFolders(folderBrowseInput(browseQuery))
        .then((result) => {
          if (cancelled) return;
          setBrowse({
            query: browseQuery,
            parentPath: result.parentPath,
            entries: result.entries,
          });
        })
        .catch(() => {
          if (cancelled) return;
          setBrowse({ query: browseQuery, parentPath: null, entries: [] });
        });
    }, BROWSE_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [browseQuery, open, pathQuery, remote, remoteCreation.browseFolders]);

  const currentBrowse = pathQuery && browse?.query === browseQuery ? browse : null;
  const loweredQuery = trimmedQuery.toLowerCase();
  const separator = preferredPathSeparator(browseQuery || displayHome || "/");
  const hasPending = pendingProject !== null;
  const suggestions = props.suggestions ?? NO_SUGGESTIONS;
  const resolveSpaceId = props.resolveSpaceId;

  const { rows, missingFolder } = useMemo(() => {
    const next: PickerRow[] = [];
    let missing: { parentKnown: boolean } | null = null;
    const textFilter = trimmedQuery.length > 0 && !pathQuery && typedRepository === null;
    if (typedRepository) {
      next.push({
        kind: "github",
        key: "github",
        pending: githubAvailable ? cloneCandidate : null,
        repository: typedRepository,
        disabledReason: remote
          ? !remoteCreation.available
            ? remoteCreation.unavailableReason
            : !githubAvailable
              ? remoteCreation.githubUnavailableReason
              : cloneCandidate
                ? null
                : t("workspace:newProject_noMatches")
          : !githubAvailable
            ? t("workspace:updateTheSpaceVibeServerToAddGitHubProjects")
            : !effectiveCloneParent
              ? t("workspace:newProject_homeUnknown")
              : cloneCandidate
                ? null
                : t("workspace:newProject_noMatches"),
      });
      if (githubAvailable) {
        next.push({ kind: "changeClone", key: "change-clone" });
        next.push({
          kind: "cloneName",
          key: "clone-name",
          repository: typedRepository,
          name: cloneNameOverride ?? defaultCloneDirectoryName(typedRepository) ?? "",
        });
      }
    } else if (pathQuery) {
      const typed = currentBrowse
        ? resolveTypedFolderRows({
            typedPath: browseQuery,
            hasTrailingSeparator: hasTrailingPathSeparator(browseQuery),
            parentPath: currentBrowse.parentPath,
            entries: currentBrowse.entries,
          })
        : null;
      // No listing (it failed, or this computer cannot list): the typed path is offered as it is.
      const listingUnknown =
        currentBrowse !== null &&
        currentBrowse.parentPath === null &&
        currentBrowse.entries.length === 0;
      const usableTyped =
        typed?.existingFolder ??
        (listingUnknown
          ? trimTrailingSeparators(expandProjectHomePath(trimmedQuery, displayHome))
          : null);
      if (usableTyped && !implicitRemoteBrowse) {
        next.push({
          kind: "useTyped",
          key: "use-typed",
          path: usableTyped,
          display: abbreviateHomePath(usableTyped, displayHome),
        });
      }
      for (const entry of currentBrowse?.entries.slice(0, MAX_FOLDER_ROWS) ?? []) {
        const parent = getBrowseDirectoryPath(entry.fullPath);
        next.push({
          kind: "folder",
          key: `browse:${entry.fullPath}`,
          path: entry.fullPath,
          name: entry.name,
          parentDisplay: abbreviateHomePath(trimTrailingSeparators(parent), displayHome),
          completable: true,
          history: null,
        });
      }
      if (typed && !typed.existingFolder) {
        // The typed folder is not there: offer to create it, beside any folders that only start
        // with what was typed.
        if (currentBrowse && currentBrowse.entries.length === 0 && !listingUnknown) {
          missing = { parentKnown: typed.createParent !== null };
        }
        if (typed.createParent && pendingEnabled) {
          next.push({
            kind: "create",
            key: "create-folder",
            path: trimTrailingSeparators(expandProjectHomePath(trimmedQuery, displayHome)),
            parentDisplay: abbreviateHomePath(
              trimTrailingSeparators(typed.createParent),
              displayHome,
            ),
          });
        }
      }
    } else if (!remote) {
      for (const row of orderedProjectRows) {
        if (!textFilter || `${row.label} ${row.cwd}`.toLowerCase().includes(loweredQuery)) {
          next.push(row);
        }
      }
      for (const suggestion of suggestions) {
        if (
          !textFilter ||
          `${suggestion.name} ${suggestion.root}`.toLowerCase().includes(loweredQuery)
        ) {
          next.push({
            kind: "folder",
            key: `history:${suggestion.key}`,
            path: suggestion.root,
            name: suggestion.name,
            parentDisplay: null,
            completable: false,
            history: { agentLabel: suggestion.agentLabel, lastActiveAt: suggestion.lastActiveAt },
          });
        }
      }
    }
    next.push({
      kind: "chooseFolder",
      key: "choose-folder",
      disabledReason: remote && !remoteCreation.available ? remoteCreation.unavailableReason : null,
    });
    // Shown only once a folder waits on the draft; another computer creates at once, so there is
    // nothing pending to add there.
    if (!remote && pendingEnabled && hasPending) {
      next.push({ kind: "addWithoutChat", key: "add-without-chat" });
    }
    // The new-thread page has no "Don't work in a project" row (owner, 2026-12-18); a Group's
    // container chat keeps it to clear its folder.
    if (
      !remote &&
      !pendingEnabled &&
      onResetToHome &&
      (props.showResetToHome || isProjectSelectionMode)
    ) {
      next.push({ kind: "reset", key: "reset" });
    }
    return { rows: next, missingFolder: missing };
  }, [
    cloneCandidate,
    cloneNameOverride,
    currentBrowse,
    browseQuery,
    displayHome,
    effectiveCloneParent,
    githubAvailable,
    hasPending,
    implicitRemoteBrowse,
    remote,
    remoteCreation.available,
    remoteCreation.githubUnavailableReason,
    remoteCreation.unavailableReason,
    isProjectSelectionMode,
    loweredQuery,
    onResetToHome,
    pathQuery,
    orderedProjectRows,
    props.showResetToHome,
    suggestions,
    pendingEnabled,
    t,
    trimmedQuery,
    typedRepository,
  ]);

  // While a project is being created or cloned on another computer, nothing else may start there.
  const createLocked = remote && (busy || remoteCreation.cloneProgress !== null);
  // A clone running for the draft (this computer) also holds every pick until it ends or is cancelled.
  const localCloneRunning = !remote && (props.cloneProgress ?? null) !== null;
  const selectableIndexes = useMemo(
    () =>
      rows.flatMap((row, index) =>
        (row.kind === "chooseFolder" && row.disabledReason !== null) ||
        (row.kind === "github" && row.disabledReason !== null) ||
        isRowLocked(row, createLocked, localCloneRunning)
          ? []
          : [index],
      ),
    [createLocked, localCloneRunning, rows],
  );
  const litSuppressed = remote && trimmedQuery.length === 0 && !litTouched;
  const litRowIndex = litSuppressed
    ? -1
    : (selectableIndexes[Math.min(litIndex, selectableIndexes.length - 1)] ?? -1);

  const finish = useCallback(() => {
    setBusy(false);
    setOpen(false);
  }, [setOpen]);

  // The server's own words plus what they usually mean (a folder already linked, a bad absolute
  // path); errors from another computer's frame are read structurally, not by `instanceof`.
  const fail = useCallback((error: unknown, fallback: string) => {
    setBusy(false);
    setErrorMessage(describeAddProjectFailure(error, fallback));
  }, []);

  // Another computer: the project is created there at once, filed in the Space, and opened.
  const createOnRemote = useCallback(
    (path: string, createIfMissing: boolean) => {
      setBusy(true);
      setErrorMessage(null);
      void remoteCreation
        .createProject({ path, spaceId: resolveSpaceId?.() ?? null, createIfMissing })
        .then(finish)
        .catch((error: unknown) =>
          fail(error, t("workspace:anErrorOccurredWhileAddingTheProject")),
        );
    },
    [fail, finish, remoteCreation, resolveSpaceId, t],
  );

  // Another computer: clone at once; the strip under the composer shows progress and Cancel.
  const cloneOnRemote = useCallback(
    (clone: NonNullable<DraftPendingProject["clone"]>) => {
      // Closing clears the field; a failed or cancelled clone brings the picker back as it was.
      const typed = query;
      const parent = cloneParent;
      const computer = computerId;
      const reopen = (message: string) => {
        if (!mountedRef.current) return;
        setComputerId(computer);
        setQuery(typed);
        setCloneParent(parent);
        setOpen(true);
        setErrorMessage(message);
      };
      setOpen(false);
      void remoteCreation
        .cloneRepository({ ...clone, spaceId: resolveSpaceId?.() ?? null })
        .then((outcome) => {
          if (outcome === "cancelled") reopen(t("git:cloneCancelledCheckProjects"));
        })
        .catch((error: unknown) => {
          reopen(
            describeAddProjectFailure(error, t("workspace:anErrorOccurredWhileAddingTheProject")),
          );
        });
    },
    [cloneParent, computerId, query, remoteCreation, resolveSpaceId, setOpen, t],
  );

  const pickFolderPath = useCallback(
    (path: string) => {
      // Project registration trims paths, which would register a sibling folder instead.
      if (hasEdgeWhitespace(path)) {
        setErrorMessage(t("workspace:projectFolderPathWhitespaceUnsupported"));
        return;
      }
      if (remote) {
        createOnRemote(path, false);
        return;
      }
      if (!onCreateProjectFromPath) {
        if (onSelectWorkspaceRoot) onSelectWorkspaceRoot(path);
        setOpen(false);
        return;
      }
      setBusy(true);
      setErrorMessage(null);
      void Promise.resolve(onCreateProjectFromPath(path))
        .then(finish)
        .catch((error: unknown) => fail(error, t("workspace:projectPicker_unableToSelectProject")));
    },
    [
      createOnRemote,
      fail,
      finish,
      onCreateProjectFromPath,
      onSelectWorkspaceRoot,
      remote,
      setOpen,
      t,
    ],
  );

  const chooseFolderWithDialog = useCallback(
    async (onPicked: (path: string) => void) => {
      const api = readNativeApi();
      if (!api) {
        setErrorMessage(t("chat:projectPicker_connecting"));
        return;
      }
      setErrorMessage(null);
      let pickedPath: string | null = null;
      try {
        pickedPath = remote ? await remoteCreation.pickFolder() : await api.dialogs.pickFolder();
      } catch (error) {
        fail(error, t("workspace:projectPicker_unableToOpenFolderPicker"));
        return;
      }
      // Nothing picked means the person closed the picker; outside the desktop app the same call
      // opens the app's own folder browser.
      if (!pickedPath) return;
      onPicked(pickedPath);
    },
    [fail, remote, remoteCreation, t],
  );

  const commitCloneName = useCallback(
    (repository: string, draft: string) => {
      const normalized = normalizeProjectDirectoryName(draft);
      if (!normalized) {
        setErrorMessage(t("workspace:chooseAValidFolderNameWithoutSlashesReservedDevice"));
        return;
      }
      setErrorMessage(null);
      setCloneNameState({ repository, name: normalized });
      setEditingCloneName(false);
      inputRef.current?.focus();
    },
    [t],
  );

  // A path the user typed with spaces around it is not the folder the listing resolves it to.
  const typedPathHasEdgeWhitespace = pathQuery && !implicitRemoteBrowse && hasEdgeWhitespace(query);
  const activateRow = useCallback(
    (row: PickerRow) => {
      if (isRowLocked(row, createLocked, localCloneRunning)) return;
      if (typedPathHasEdgeWhitespace && (row.kind === "useTyped" || row.kind === "create")) {
        setErrorMessage(t("workspace:projectFolderPathWhitespaceUnsupported"));
        return;
      }
      switch (row.kind) {
        case "project": {
          setErrorMessage(null);
          const selection = onSelectProject
            ? onSelectProject(row.projectId)
            : onSelectWorkspaceRoot?.(row.cwd);
          void Promise.resolve(selection)
            .then(() => setOpen(false))
            .catch((error: unknown) =>
              fail(error, t("workspace:projectPicker_unableToSelectProject")),
            );
          return;
        }
        case "folder":
          pickFolderPath(row.path);
          return;
        case "github":
          if (!row.pending || row.disabledReason) return;
          if (remote) {
            if (remoteCreation.cloneProgress === null) cloneOnRemote(row.pending.clone!);
            return;
          }
          onPickPendingProject?.(row.pending);
          setOpen(false);
          return;
        case "useTyped":
          pickFolderPath(row.path);
          return;
        case "changeClone":
          void chooseFolderWithDialog((picked) => {
            if (hasEdgeWhitespace(picked)) {
              setErrorMessage(t("workspace:projectFolderPathWhitespaceUnsupported"));
              return;
            }
            setCloneParent(picked);
          });
          return;
        case "cloneName":
          setCloneNameDraft(row.name);
          setEditingCloneName(true);
          return;
        case "create":
          if (remote) {
            createOnRemote(row.path, true);
            return;
          }
          onPickPendingProject?.({ root: row.path, createFolder: true });
          setOpen(false);
          return;
        case "chooseFolder":
          if (row.disabledReason) return;
          if (inFrame && pendingEnabled) {
            // Inside a remote workspace the host picks the folder, on this computer.
            setOpen(false);
            delegateAddProjectToHost();
            return;
          }
          void chooseFolderWithDialog(pickFolderPath);
          return;
        case "addWithoutChat":
          setBusy(true);
          setErrorMessage(null);
          void onAddPendingWithoutChat?.()
            .then(finish)
            .catch((error: unknown) =>
              fail(error, t("workspace:anErrorOccurredWhileAddingTheProject")),
            );
          return;
        case "reset":
          void Promise.resolve(onResetToHome?.())
            .then(() => setOpen(false))
            .catch((error: unknown) =>
              fail(error, t("workspace:projectPicker_unableToUpdateProject")),
            );
          return;
      }
    },
    [
      chooseFolderWithDialog,
      cloneOnRemote,
      createLocked,
      localCloneRunning,
      createOnRemote,
      fail,
      finish,
      inFrame,
      pendingEnabled,
      remote,
      remoteCreation.cloneProgress,
      onAddPendingWithoutChat,
      onPickPendingProject,
      onResetToHome,
      onSelectProject,
      onSelectWorkspaceRoot,
      pickFolderPath,
      setOpen,
      t,
      typedPathHasEdgeWhitespace,
    ],
  );

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const count = selectableIndexes.length;
      if (count === 0) return;
      if (litSuppressed) {
        // The first arrow lights the first (or, going up, the last) row.
        setLitTouched(true);
        setLitIndex(event.key === "ArrowDown" ? 0 : count - 1);
        return;
      }
      followLitRef.current = true;
      setLitIndex((current) => (current + (event.key === "ArrowDown" ? 1 : count - 1)) % count);
      return;
    }
    const lit = litRowIndex >= 0 ? rows[litRowIndex] : undefined;
    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      // In the dock this field sits inside the composer's form: Enter must not send the message.
      event.preventDefault();
      if (lit) activateRow(lit);
      return;
    }
    if (event.key === "Tab" && !event.shiftKey && lit?.kind === "folder" && lit.completable) {
      event.preventDefault();
      setQuery(hasTrailingPathSeparator(lit.path) ? lit.path : `${lit.path}${separator}`);
      setLitIndex(0);
    }
  };

  // A pin reorders the list: the highlight stays on its project, so Enter never picks another.
  const litKeyRef = useRef<string | null>(null);
  useLayoutEffect(() => {
    const moved = selectableIndexes.findIndex((index) => rows[index]?.key === litKeyRef.current);
    if (moved >= 0) setLitIndex(moved);
    // Only a reorder moves the highlight; typing and arrows set it themselves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderedProjectRows]);
  useLayoutEffect(() => {
    litKeyRef.current = rows[litRowIndex]?.key ?? null;
  }, [litRowIndex, rows]);

  const followLitRef = useRef(false);
  const listRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!followLitRef.current) return;
    followLitRef.current = false;
    listRef.current?.querySelector('[data-lit="true"]')?.scrollIntoView({ block: "nearest" });
  }, [litRowIndex]);

  // The popup dismisses itself; in the dock, Escape and a press outside do the same. Presses are
  // marked through React, so a menu the list opens (another computer) still counts as inside.
  const pressedInsideRef = useRef(false);
  const markPressInside = useCallback(() => {
    pressedInsideRef.current = true;
  }, []);
  const dockOpen = inDock && open;
  useEffect(() => {
    if (!dockOpen) return;
    inputRef.current?.focus({ preventScroll: true });
    pressedInsideRef.current = false;
    const onPointerDown = () => {
      if (!pressedInsideRef.current) {
        setOpen(false);
        // Focus belongs to whatever was pressed, not back to the trigger.
        restoreFocusRef.current = false;
      }
      pressedInsideRef.current = false;
    };
    // Focus can fall to the page (a press on empty space); Escape still closes from there.
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape" && event.target === document.body) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [dockOpen, setOpen]);
  const closeOnEscape = (event: KeyboardEvent<HTMLElement>) => {
    // Escape that only cancels an IME composition keeps the list and what was typed.
    if (event.key !== "Escape" || !open || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.stopPropagation();
    setOpen(false);
  };
  const panelMounted = useMountedThroughDisclosure(open);
  useEffect(() => {
    if (open || !restoreFocusRef.current) return;
    restoreFocusRef.current = false;
    const row = dockPanelRef.current?.querySelector<HTMLElement>(
      '[data-testid="project-picker-trigger"]',
    );
    (row ?? dockTriggerRef.current?.querySelector("button"))?.focus({ preventScroll: true });
  }, [open]);

  const canPickOtherComputer =
    readExecutionContext()?.controller.capabilities.remoteConnections === true;
  const selectComputer = (id: string) => {
    setComputerId(id === remoteCreation.localId ? null : id);
    setCloneParent(null);
    setEditingCloneName(false);
    setBrowse(null);
    setLitIndex(0);
    setLitTouched(false);
    setErrorMessage(null);
  };
  const addOnAnotherComputer = () => {
    setOpen(false);
    delegateAddProjectToHost();
  };
  // A 24px ghost chip in muted 12px text; only the computer menu fills on hover.
  const chipClassName =
    "h-6 shrink-0 gap-1 rounded-lg px-2 text-ui-xs font-normal text-muted-foreground";
  const chipHoverClassName =
    "transition-colors hover:bg-[var(--color-background-elevated-secondary)] hover:text-[var(--color-text-foreground)]";
  const computerChip =
    inFrame && pendingEnabled ? (
      // Inside a remote workspace the host owns adding projects and choosing the computer.
      <button
        type="button"
        data-testid="new-project-computer"
        className={cn("inline-flex items-center", chipClassName, chipHoverClassName)}
        onClick={addOnAnotherComputer}
      >
        <DeviceComputerIcon className="size-3.5" aria-hidden />
        {t("workspace:newProject_thisComputer")}
      </button>
    ) : canPickOtherComputer && pendingEnabled ? (
      <span data-testid="new-project-computer" className="inline-flex shrink-0">
        <ComputerPicker
          computers={remoteCreation.computers}
          value={remoteCreation.computerId}
          disabled={busy || remoteCreation.cloneProgress !== null}
          purpose={t("workspace:newProject_addOnComputer")}
          onChange={selectComputer}
          onReconnect={remoteCreation.reconnect}
          onManage={() => {
            setOpen(false);
            remoteCreation.navigate("/settings?section=connections");
          }}
          triggerIcon={<DeviceComputerIcon className="size-3.5" aria-hidden />}
          triggerClassName={cn(chipClassName, chipHoverClassName)}
        />
      </span>
    ) : (
      <span
        data-testid="new-project-computer"
        className={cn("inline-flex items-center", chipClassName)}
      >
        <DeviceComputerIcon className="size-3.5" aria-hidden />
        {t("workspace:newProject_thisComputer")}
      </span>
    );

  const pendingName = pendingProject
    ? (pendingProject.clone?.directoryName ?? basename(pendingProject.root))
    : null;
  const selectedProject = isProjectSelectionMode
    ? (projectRows.find((row) => row.projectId === props.selectedProjectId) ?? null)
    : (projectRows.find((row) => row.cwd === props.selectedWorkspaceRoot) ?? null);

  const renderRow = (row: PickerRow, index: number): ReactNode => {
    const lit = index === litRowIndex;
    const rowLocked = isRowLocked(row, createLocked, localCloneRunning);
    const common = {
      type: "button" as const,
      role: "option" as const,
      "aria-selected": lit,
      "data-lit": lit ? "true" : undefined,
      disabled: rowLocked,
      title: rowLocked ? PENDING_PICK_LOCKED_REASON : undefined,
      onMouseEnter: () => {
        const position = selectableIndexes.indexOf(index);
        if (position >= 0) {
          setLitTouched(true);
          setLitIndex(position);
        }
      },
      onClick: () => activateRow(row),
    };
    switch (row.kind) {
      case "project": {
        const selected = !pendingProject && selectedProject?.projectId === row.projectId;
        const pinned = pinnedIds.has(row.projectId);
        const button = (
          <button
            key={row.key}
            {...common}
            data-testid="new-project-row"
            className={cn(
              ROW_CLASS_NAME,
              lit && ROW_LIT_CLASS_NAME,
              selected && "bg-open-item",
              inDock && "pr-8",
            )}
          >
            {inDock ? (
              <ProjectSidebarIcon
                cwd={row.cwd}
                expanded={false}
                appearance={row.appearance}
                glyphClassName={ROW_ICON_CLASS_NAME}
              />
            ) : (
              <FolderIcon className={ROW_ICON_CLASS_NAME} aria-hidden />
            )}
            <span className={cn("min-w-0 truncate", selected && "font-medium")}>{row.label}</span>
            {selected ? <CheckIcon className="ml-auto size-3.5 shrink-0" aria-hidden /> : null}
          </button>
        );
        if (!inDock) return button;
        return (
          <div key={row.key} className="group/project relative flex shrink-0">
            {button}
            <IconButton
              size="icon-xs"
              label={pinActionLabel(row.label, pinned)}
              data-testid="new-project-pin"
              aria-pressed={pinned}
              onClick={() => togglePin(row.projectId, !pinned)}
              className={cn(
                "absolute top-0.5 right-1 text-muted-foreground",
                !pinned &&
                  !lit &&
                  "opacity-0 group-hover/project:opacity-100 focus-visible:opacity-100",
              )}
            >
              <PinStatusIcon pinned={pinned} className="size-3.5" aria-hidden />
            </IconButton>
          </div>
        );
      }
      case "folder": {
        const picked = pendingProject?.root === row.path;
        return (
          <button
            key={row.key}
            {...common}
            data-testid="new-project-row"
            className={cn(ROW_CLASS_NAME, lit && ROW_LIT_CLASS_NAME, picked && "bg-open-item")}
          >
            <FolderIcon className={ROW_ICON_CLASS_NAME} aria-hidden />
            <span className={cn("min-w-0 truncate", picked && "font-medium")}>{row.name}</span>
            {picked ? <CheckIcon className="size-3.5 shrink-0" aria-hidden /> : null}
            {row.parentDisplay ? (
              <span className={cn(ROW_DETAIL_CLASS_NAME, "font-mono")}>{row.parentDisplay}</span>
            ) : row.history ? (
              <span className={ROW_DETAIL_CLASS_NAME}>
                {t("workspace:newProject_agentAndTime", {
                  agent: row.history.agentLabel,
                  time: formatRelativeTimeAgo(row.history.lastActiveAt),
                })}
              </span>
            ) : (
              <span className="ml-auto" />
            )}
            {lit && row.completable ? (
              <span className="flex shrink-0 items-center gap-1 text-ui-xs text-muted-foreground">
                <ShortcutKbd shortcutLabel={t("workspace:newProject_tabKey")} />
                {t("workspace:newProject_tabCompletes")}
              </span>
            ) : null}
          </button>
        );
      }
      case "github": {
        // The folder it clones into, not the clone itself (mock fix-1); a changed folder name shows
        // on the "Clone into another folder name…" row.
        const parentPath = row.pending
          ? (row.pending.clone?.destinationParent ?? getBrowseDirectoryPath(row.pending.root))
          : null;
        const target =
          parentPath === null
            ? null
            : abbreviateHomePath(trimTrailingSeparators(parentPath), displayHome);
        return (
          <button
            key={row.key}
            {...common}
            disabled={row.disabledReason !== null || common.disabled}
            title={row.disabledReason ?? undefined}
            data-testid="new-project-github-row"
            className={cn(ROW_CLASS_NAME, lit && ROW_LIT_CLASS_NAME)}
          >
            <GitHubMarkIcon className={ROW_ICON_CLASS_NAME} aria-hidden />
            <span className="max-w-[60%] shrink-0 truncate">{row.repository}</span>
            {row.disabledReason ? (
              <span className={ROW_DETAIL_CLASS_NAME}>{row.disabledReason}</span>
            ) : (
              <span className={ROW_DETAIL_CLASS_NAME}>
                {t("workspace:newProject_clonesInto")}{" "}
                <span className="font-mono">{target ?? ""}</span>
              </span>
            )}
          </button>
        );
      }
      case "useTyped": {
        return (
          <button
            key={row.key}
            {...common}
            data-testid="new-project-use-typed"
            className={cn(ROW_CLASS_NAME, lit && ROW_LIT_CLASS_NAME)}
          >
            <FolderIcon className={ROW_ICON_CLASS_NAME} aria-hidden />
            <span className="min-w-0 truncate">{t("workspace:newProject_useFolder")}</span>
            <span className={cn(ROW_DETAIL_CLASS_NAME, "font-mono")}>{row.display}</span>
          </button>
        );
      }
      case "cloneName":
        return editingCloneName ? (
          <div
            key={row.key}
            className={cn(ROW_CLASS_NAME, "bg-[var(--color-background-elevated-secondary)]")}
          >
            <FolderIcon className={ROW_ICON_CLASS_NAME} aria-hidden />
            <input
              autoFocus
              value={cloneNameDraft}
              spellCheck={false}
              autoComplete="off"
              aria-label={t("workspace:newProject_cloneNameLabel")}
              data-testid="new-project-clone-name-input"
              className="font-mono h-full min-w-0 flex-1 bg-transparent text-ui outline-none"
              onChange={(event) => setCloneNameDraft(event.target.value)}
              onKeyDown={(event) => {
                event.stopPropagation();
                if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  commitCloneName(row.repository, cloneNameDraft);
                } else if (event.key === "Escape") {
                  event.preventDefault();
                  setErrorMessage(null);
                  setEditingCloneName(false);
                  inputRef.current?.focus();
                }
              }}
            />
          </div>
        ) : (
          <button
            key={row.key}
            {...common}
            data-testid="new-project-clone-name"
            className={cn(ROW_CLASS_NAME, lit && ROW_LIT_CLASS_NAME)}
          >
            <FolderIcon className={ROW_ICON_CLASS_NAME} aria-hidden />
            <span className="min-w-0 truncate">{t("workspace:newProject_cloneName")}</span>
            {cloneNameOverride ? (
              <span className={cn(ROW_DETAIL_CLASS_NAME, "font-mono")}>{cloneNameOverride}</span>
            ) : null}
          </button>
        );
      case "changeClone":
        return (
          <button
            key={row.key}
            {...common}
            data-testid="new-project-change-clone"
            className={cn(ROW_CLASS_NAME, lit && ROW_LIT_CLASS_NAME)}
          >
            <FolderIcon className={ROW_ICON_CLASS_NAME} aria-hidden />
            <span className="min-w-0 truncate">{t("workspace:newProject_changeClone")}</span>
          </button>
        );
      case "create":
        return (
          <button
            key={row.key}
            {...common}
            data-testid="new-project-create-folder"
            className={cn(ROW_CLASS_NAME, lit && ROW_LIT_CLASS_NAME)}
          >
            <FolderAddIcon className={ROW_ICON_CLASS_NAME} aria-hidden />
            <span className="min-w-0 truncate">{t("workspace:newProject_createFolder")}</span>
            <span className={cn(ROW_DETAIL_CLASS_NAME, "font-mono")}>
              {t("workspace:newProject_createFolderIn", { path: row.parentDisplay })}
            </span>
          </button>
        );
      case "chooseFolder":
        return (
          <button
            key={row.key}
            {...common}
            disabled={row.disabledReason !== null || common.disabled}
            title={row.disabledReason ?? undefined}
            data-testid="new-project-choose-folder"
            className={cn(ROW_CLASS_NAME, lit && ROW_LIT_CLASS_NAME)}
          >
            <FolderOpenIcon className={ROW_ICON_CLASS_NAME} aria-hidden />
            <span className="min-w-0 truncate">{t("workspace:newProject_chooseFolder")}</span>
            <span className={ROW_DETAIL_CLASS_NAME}>
              {row.disabledReason ??
                t(
                  folderPickerDetailKey({
                    nativePicker: hasNativeFolderPicker() && !remote,
                    platform: getNavigatorPlatform(),
                  }),
                )}
            </span>
          </button>
        );
      case "addWithoutChat":
        return (
          <button
            key={row.key}
            {...common}
            disabled={busy}
            data-testid="new-project-add-without-chat"
            className={cn(ROW_CLASS_NAME, lit && ROW_LIT_CLASS_NAME)}
          >
            <PlusIcon className={ROW_ICON_CLASS_NAME} aria-hidden />
            <span className="min-w-0 truncate">
              {busy ? t("workspace:newProject_adding") : t("workspace:newProject_addWithoutChat")}
            </span>
          </button>
        );
      case "reset":
        return (
          <button
            key={row.key}
            {...common}
            data-testid="new-project-reset"
            className={cn(ROW_CLASS_NAME, lit && ROW_LIT_CLASS_NAME)}
          >
            <XIcon className={ROW_ICON_CLASS_NAME} aria-hidden />
            <span className="min-w-0 truncate">
              {t("workspace:projectPicker_dontWorkInProject")}
            </span>
          </button>
        );
    }
  };

  const firstActionIndex = rows.findIndex(
    (row) => row.kind === "chooseFolder" || row.kind === "addWithoutChat" || row.kind === "reset",
  );
  const projectRowCount = rows.filter((row) => row.kind === "project").length;
  const historyRowCount = rows.filter((row) => row.kind === "folder" && !row.completable).length;
  const firstHistoryIndex = rows.findIndex((row) => row.kind === "folder" && !row.completable);
  const listedRows = rows.slice(0, firstActionIndex);
  const actionRows = rows.slice(firstActionIndex);
  const nothingListed = listedRows.length === 0;

  // A folder that is not a project (a Group's working folder, a worktree) shows by its name.
  const triggerLabel =
    selectedProject?.label ??
    (props.selectedWorkspaceRoot ? basename(props.selectedWorkspaceRoot) : null) ??
    t("workspace:projectPicker_workInProject");
  const popoverTrigger = pendingProject ? (
    <PopoverTrigger
      render={
        <Button
          variant="ghost"
          size="sm"
          data-testid="project-picker-trigger"
          aria-label={t("workspace:newProject_changeProject")}
          className="min-w-0 max-w-64 gap-1.5 px-2 text-[var(--color-text-foreground)]"
        />
      }
    >
      <FolderIcon className="size-4 shrink-0" aria-hidden />
      <span className="min-w-0 truncate font-medium">{pendingName}</span>
      <ChevronDownIcon className="size-3.5 shrink-0" aria-hidden />
    </PopoverTrigger>
  ) : (
    <div className={cn("relative inline-flex", COMPOSER_TILE_NAME_CLASS_NAME)}>
      <PopoverTrigger
        render={
          <PickerTriggerButton
            data-testid={
              isProjectSelectionMode ? "project-picker-trigger" : "workspace-picker-trigger"
            }
            icon={<FolderIcon className="size-3.5" />}
            label={triggerLabel}
            variant="tile"
            className={cn(
              COMPOSER_TILE_LABEL_CLASS_NAME,
              "w-full max-w-none shrink text-[var(--color-text-foreground)] sm:max-w-none",
            )}
          />
        }
      />
    </div>
  );

  const panel = (
    <div
      className={cn(
        "flex w-full min-w-0 flex-col gap-1 p-1",
        inDock && "max-h-(--composer-dock-max-height)",
      )}
      data-testid="new-project-picker"
    >
      <div className="flex shrink-0 items-center gap-1">
        <div
          className={cn(
            "flex h-8 min-w-0 flex-1 items-center gap-2 rounded-lg border border-transparent pl-3",
            // The dock is already on the field fill, so its field is one step up.
            inDock
              ? "bg-[var(--color-background-elevated-secondary)] pr-3"
              : "bg-[var(--color-background-control-opaque)] pr-1",
            props.folderDropActive &&
              !remote &&
              "border-[color:var(--color-border-focus)] bg-foreground/6",
          )}
        >
          <SearchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <input
            ref={inputRef}
            autoFocus
            value={query}
            spellCheck={false}
            autoComplete="off"
            aria-label={t("workspace:newProject_search")}
            placeholder={t("workspace:newProject_search")}
            data-testid="new-project-search"
            className="font-system-ui h-full min-w-0 flex-1 bg-transparent text-ui outline-none placeholder:text-[var(--color-text-foreground-tertiary)]"
            onChange={(event) => {
              setQuery(event.target.value);
              setLitIndex(0);
              setLitTouched(false);
              setEditingCloneName(false);
            }}
            onKeyDown={handleKeyDown}
          />
          {inDock ? null : computerChip}
        </div>
        {inDock ? computerChip : null}
      </div>
      <div
        ref={listRef}
        // Presses in the list keep the caret in the search field.
        onMouseDown={(event) => {
          if (inDock && !(event.target instanceof HTMLInputElement)) event.preventDefault();
        }}
        className={cn(
          "flex flex-col overflow-y-auto",
          // About five rows, then it scrolls; fewer when the window has no room.
          inDock ? "max-h-40 min-h-7" : "max-h-72",
        )}
        role="listbox"
      >
        {listedRows.map((row, index) => (
          <div key={row.key} className="contents">
            {index === 0 && projectRowCount > 0 ? (
              <div className={GROUP_LABEL_CLASS_NAME}>
                {t("workspace:newProject_groupProjects")}
              </div>
            ) : null}
            {index === firstHistoryIndex && historyRowCount > 0 ? (
              <div className={GROUP_LABEL_CLASS_NAME}>{t("workspace:newProject_groupHistory")}</div>
            ) : null}
            {renderRow(row, index)}
          </div>
        ))}
        {missingFolder ? (
          <div
            data-testid="new-project-missing"
            className="px-2 py-1 text-ui text-muted-foreground"
          >
            {t("workspace:newProject_noFolderAtPath")}
          </div>
        ) : null}
        {nothingListed && !missingFolder && trimmedQuery.length > 0 ? (
          <div className="px-2 py-1 text-ui text-muted-foreground">
            {t("workspace:newProject_noMatches")}
          </div>
        ) : null}
      </div>
      <div className="flex shrink-0 flex-col pt-1">
        {actionRows.map((row, index) => renderRow(row, firstActionIndex + index))}
        {errorMessage ? (
          <div role="alert" className="px-2 py-1 text-ui-sm text-destructive">
            {errorMessage}
          </div>
        ) : null}
      </div>
    </div>
  );
  const strip =
    pendingEnabled && (pendingProject || remoteCreation.cloneProgress !== null) ? (
      <PendingProjectStrip
        cloneProgress={remoteCreation.cloneProgress ?? props.cloneProgress ?? null}
        onCancelClone={
          remoteCreation.cloneProgress !== null ? remoteCreation.cancelClone : props.onCancelClone
        }
        onClear={onClearPendingProject ?? noop}
        detailClassName={inDock ? "ml-auto" : undefined}
      />
    ) : null;
  const isCloning = (remoteCreation.cloneProgress ?? props.cloneProgress ?? null) !== null;
  const dropZone = remote ? {} : { [FOLDER_DROP_ZONE_ATTRIBUTE]: props.folderDropZoneId ?? "" };

  if (inDock) {
    return (
      <>
        {pendingProject ? null : (
          <div
            ref={dockTriggerRef}
            className={cn("relative inline-flex", COMPOSER_TILE_NAME_CLASS_NAME)}
            onPointerDownCapture={markPressInside}
            onKeyDown={closeOnEscape}
          >
            <PickerTriggerButton
              data-testid={
                isProjectSelectionMode ? "project-picker-trigger" : "workspace-picker-trigger"
              }
              icon={<FolderIcon className="size-3.5" />}
              label={triggerLabel}
              variant="tile"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
              className={cn(
                COMPOSER_TILE_LABEL_CLASS_NAME,
                "w-full max-w-none shrink text-[var(--color-text-foreground)] sm:max-w-none",
              )}
            />
          </div>
        )}
        {props.dockSlot
          ? createPortal(
              <div
                ref={dockPanelRef}
                onPointerDownCapture={markPressInside}
                onKeyDown={closeOnEscape}
                {...(open ? dropZone : {})}
              >
                {strip && (!open || isCloning) ? (
                  <div
                    data-testid="new-project-picked"
                    className="flex min-w-0 items-center gap-2 p-1"
                  >
                    {pendingProject ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        data-testid="project-picker-trigger"
                        aria-label={t("workspace:newProject_changeProject")}
                        aria-expanded={false}
                        onClick={() => setOpen(true)}
                        className="min-w-0 max-w-64 gap-1.5 px-2 text-[var(--color-text-foreground)]"
                      >
                        <FolderIcon className="size-4 shrink-0" aria-hidden />
                        <span className="min-w-0 truncate font-medium">{pendingName}</span>
                      </Button>
                    ) : null}
                    {strip}
                  </div>
                ) : null}
                {panelMounted && (open || !strip) ? panel : null}
              </div>,
              props.dockSlot,
            )
          : null}
      </>
    );
  }

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        {popoverTrigger}
        <PopoverPopup
          align={props.align ?? "start"}
          side={props.side ?? "bottom"}
          className="w-[440px] max-w-[calc(100vw-1rem)] [&>[data-slot=popover-viewport]]:p-0"
          {...dropZone}
        >
          {panel}
        </PopoverPopup>
      </Popover>
      {strip}
    </>
  );
});

/**
 * What follows a picked folder that is not a project yet: the "New project" chip, what happens
 * next (or the running clone's progress with Cancel) and the button that drops the pick.
 */
export const PendingProjectStrip = memo(function PendingProjectStrip(props: {
  cloneProgress: string | null;
  onCancelClone?: (() => void) | undefined;
  onClear: () => void;
  /** Where the detail sits; the dock row pushes it to the far end. */
  detailClassName?: string | undefined;
}) {
  const { t } = useTranslation();
  const cloning = props.cloneProgress !== null;
  const cancelling = props.cloneProgress === PENDING_CLONE_CANCELLING_MESSAGE;
  return (
    <>
      <span
        data-testid="new-project-badge"
        className="inline-flex h-5 shrink-0 items-center rounded-lg bg-foreground/5 px-2 text-ui-xs font-medium text-[var(--color-text-foreground)] dark:bg-foreground/12"
      >
        {t("workspace:newProject_badge")}
      </span>
      {cloning ? (
        <>
          <span
            role="status"
            data-testid="new-project-clone-progress"
            className={cn(
              "min-w-0 truncate text-ui-xs text-muted-foreground",
              props.detailClassName,
            )}
          >
            {props.cloneProgress}
          </span>
          {props.onCancelClone ? (
            <Button
              variant="ghost"
              size="sm"
              data-testid="new-project-cancel-clone"
              disabled={cancelling}
              onClick={props.onCancelClone}
            >
              {t("workspace:cancelClone")}
            </Button>
          ) : null}
        </>
      ) : (
        <span
          className={cn("min-w-0 truncate text-ui-xs text-muted-foreground", props.detailClassName)}
        >
          {t("workspace:newProject_createdOnSend")}
        </span>
      )}
      <IconButton
        label={t("workspace:newProject_dontUseFolder")}
        data-testid="new-project-clear"
        disabled={cloning}
        onClick={props.onClear}
      >
        <XIcon className="size-4" aria-hidden />
      </IconButton>
    </>
  );
});
