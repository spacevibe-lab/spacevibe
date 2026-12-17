// FILE: NewProjectPicker.tsx
// Purpose: The "Work in a project" picker of the new-thread page with the "new-project-picker"
//          switch on. One field takes a search, a pasted path or owner/repo; picking a folder
//          that is not a project yet waits on the draft until the first send.
// Layer: Chat / empty-state entrypoint

import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import type { FilesystemBrowseEntry, ProjectId } from "@spacevibe/contracts";

import { useTranslation } from "~/i18n";
import {
  CheckIcon,
  ChevronDownIcon,
  DeviceComputerIcon,
  FolderIcon,
  GitHubMarkIcon,
  PlusIcon,
  XIcon,
} from "~/lib/icons";
import { requestCreateProjectDialog } from "~/lib/hosts/workspaceFrame";
import { readExecutionContext } from "~/lib/hosts/executionContext";
import { useGitHubProvisioningAvailable } from "~/lib/githubProvisioningCapability";
import { PENDING_CLONE_CANCELLING_MESSAGE } from "~/lib/pendingDraftProject";
import {
  buildPendingClone,
  folderPickerDetailKey,
  resolveTypedFolderRows,
  type ProjectSuggestion,
} from "~/lib/newProjectPicker";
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
import { useStore } from "../../store";
import { useWorkspacePathsStore } from "../../workspacePathsStore";
import { abbreviateHomePath } from "../sidebarHoverCardAnchors";
import { Button } from "../ui/button";
import { IconButton } from "../ui/icon-button";
import { ShortcutKbd } from "../ui/kbd";
import { Popover, PopoverPopup, PopoverTrigger } from "../ui/popover";
import { PickerTriggerButton } from "./PickerTriggerButton";
import { COMPOSER_TILE_LABEL_CLASS_NAME, COMPOSER_TILE_NAME_CLASS_NAME } from "./composerTiles";

const MAX_FOLDER_ROWS = 8;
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
  /** What the draft picked that is not a project yet. */
  pendingProject: DraftPendingProject | null;
  onPickPendingProject: (pending: DraftPendingProject) => void;
  onClearPendingProject: () => void;
  /** "Add without a chat": creates the pending project at once. */
  onAddPendingWithoutChat: () => Promise<void>;
  /** The running clone's progress line; null when nothing is cloning. */
  cloneProgress?: string | null;
  /** Cancels the running clone; the message and the pick stay. */
  onCancelClone?: (() => void) | undefined;
  /** Folders from the agents' history that are not projects yet. */
  suggestions: readonly ProjectSuggestion[];
  /** Controlled open state, so the suggestion list can hide while the picker is open. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

type PickerRow =
  | { kind: "project"; key: string; projectId: ProjectId; cwd: string; label: string }
  | {
      kind: "folder";
      key: string;
      path: string;
      name: string;
      parentDisplay: string | null;
      completable: boolean;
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
  | { kind: "useTyped"; key: string; path: string; display: string }
  | { kind: "create"; key: string; path: string; parentDisplay: string }
  | { kind: "chooseFolder"; key: string }
  | { kind: "addWithoutChat"; key: string; disabled: boolean }
  | { kind: "reset"; key: string };

function basename(path: string): string {
  return path.split(/[\\/]/).findLast((segment) => segment.length > 0) ?? path;
}

function trimTrailingSeparators(path: string): string {
  return path.length > 1 ? path.replace(/[\\/]+$/, "") : path;
}

function hasNativeFolderPicker(): boolean {
  return typeof window !== "undefined" && Boolean(window.desktopBridge?.pickFolder);
}

const ROW_CLASS_NAME =
  "flex h-7 w-full min-w-0 items-center gap-2 rounded-lg px-2 text-left text-ui text-[var(--color-text-foreground)] transition-colors disabled:cursor-not-allowed disabled:opacity-64";
const ROW_LIT_CLASS_NAME = "bg-[var(--color-background-elevated-secondary)]";
const ROW_ICON_CLASS_NAME = "size-4 shrink-0 text-muted-foreground";
const GROUP_LABEL_CLASS_NAME = "px-2 pt-2 pb-1 text-ui-xs text-muted-foreground";
const ROW_DETAIL_CLASS_NAME = "ml-auto min-w-0 shrink truncate text-ui-sm text-muted-foreground";

export const NewProjectPicker = memo(function NewProjectPicker(props: NewProjectPickerProps) {
  const { t } = useTranslation();
  const {
    pendingProject,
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
  const [browse, setBrowse] = useState<{
    query: string;
    parentPath: string | null;
    entries: readonly FilesystemBrowseEntry[];
  } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const setOpen = useCallback(
    (next: boolean) => {
      setOpenState(next);
      props.onOpenChange?.(next);
      if (!next) {
        setQuery("");
        setLitIndex(0);
        setErrorMessage(null);
        setCloneParent(null);
        setBrowse(null);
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
          };
        }),
    [projects],
  );

  const trimmedQuery = deferredQuery.trim();
  const pathQuery = trimmedQuery.length > 0 && isFilesystemBrowseQuery(trimmedQuery);
  const githubAvailable = useGitHubProvisioningAvailable();
  // Never a literal "~": without a home folder the clone waits for a parent the user picks.
  const effectiveCloneParent = cloneParent ?? homeDir;
  const typedRepository = useMemo(
    () => (pathQuery ? null : parseGitHubRepositoryInput(trimmedQuery)),
    [pathQuery, trimmedQuery],
  );
  const cloneCandidate = useMemo(
    () =>
      pathQuery || !effectiveCloneParent
        ? null
        : buildPendingClone(trimmedQuery, effectiveCloneParent),
    [effectiveCloneParent, pathQuery, trimmedQuery],
  );

  // Typing a path lists the matching folders live.
  useEffect(() => {
    if (!open || !pathQuery) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      const api = readNativeApi();
      if (!api?.filesystem) return;
      void api.filesystem
        .browse(folderBrowseInput(trimmedQuery))
        .then((result) => {
          if (cancelled) return;
          setBrowse({
            query: trimmedQuery,
            parentPath: result.parentPath,
            entries: result.entries,
          });
        })
        .catch(() => {
          if (cancelled) return;
          setBrowse({ query: trimmedQuery, parentPath: null, entries: [] });
        });
    }, BROWSE_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, pathQuery, trimmedQuery]);

  const currentBrowse = pathQuery && browse?.query === trimmedQuery ? browse : null;
  const loweredQuery = trimmedQuery.toLowerCase();
  const separator = preferredPathSeparator(trimmedQuery || homeDir || "/");
  const hasPending = pendingProject !== null;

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
        disabledReason: !githubAvailable
          ? t("workspace:updateTheSpaceVibeServerToAddGitHubProjects")
          : !effectiveCloneParent
            ? t("workspace:newProject_homeUnknown")
            : cloneCandidate
              ? null
              : t("workspace:newProject_noMatches"),
      });
      if (githubAvailable) next.push({ kind: "changeClone", key: "change-clone" });
    } else if (pathQuery) {
      const typed = currentBrowse
        ? resolveTypedFolderRows({
            typedPath: trimmedQuery,
            hasTrailingSeparator: hasTrailingPathSeparator(trimmedQuery),
            parentPath: currentBrowse.parentPath,
            entries: currentBrowse.entries,
          })
        : null;
      if (typed?.existingFolder) {
        next.push({
          kind: "useTyped",
          key: "use-typed",
          path: typed.existingFolder,
          display: abbreviateHomePath(typed.existingFolder, homeDir),
        });
      }
      for (const entry of currentBrowse?.entries.slice(0, MAX_FOLDER_ROWS) ?? []) {
        const parent = getBrowseDirectoryPath(entry.fullPath);
        next.push({
          kind: "folder",
          key: `browse:${entry.fullPath}`,
          path: entry.fullPath,
          name: entry.name,
          parentDisplay: abbreviateHomePath(trimTrailingSeparators(parent), homeDir),
          completable: true,
        });
      }
      if (typed && !typed.existingFolder) {
        // The typed folder is not there: offer to create it, beside any folders that only start
        // with what was typed.
        if (currentBrowse && currentBrowse.entries.length === 0) {
          missing = { parentKnown: typed.createParent !== null };
        }
        if (typed.createParent) {
          next.push({
            kind: "create",
            key: "create-folder",
            path: trimTrailingSeparators(expandProjectHomePath(trimmedQuery, homeDir)),
            parentDisplay: abbreviateHomePath(trimTrailingSeparators(typed.createParent), homeDir),
          });
        }
      }
    } else {
      for (const row of projectRows) {
        if (!textFilter || `${row.label} ${row.cwd}`.toLowerCase().includes(loweredQuery)) {
          next.push(row);
        }
      }
      for (const suggestion of props.suggestions) {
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
          });
        }
      }
    }
    next.push({ kind: "chooseFolder", key: "choose-folder" });
    next.push({ kind: "addWithoutChat", key: "add-without-chat", disabled: !hasPending });
    if (onResetToHome && (props.showResetToHome || isProjectSelectionMode)) {
      next.push({ kind: "reset", key: "reset" });
    }
    return { rows: next, missingFolder: missing };
  }, [
    cloneCandidate,
    currentBrowse,
    effectiveCloneParent,
    githubAvailable,
    hasPending,
    homeDir,
    isProjectSelectionMode,
    loweredQuery,
    onResetToHome,
    pathQuery,
    projectRows,
    props.showResetToHome,
    props.suggestions,
    t,
    trimmedQuery,
    typedRepository,
  ]);

  const selectableIndexes = useMemo(
    () =>
      rows.flatMap((row, index) =>
        (row.kind === "addWithoutChat" && row.disabled) ||
        (row.kind === "github" && row.disabledReason !== null)
          ? []
          : [index],
      ),
    [rows],
  );
  const litRowIndex = selectableIndexes[Math.min(litIndex, selectableIndexes.length - 1)] ?? -1;

  const finish = useCallback(() => {
    setBusy(false);
    setOpen(false);
  }, [setOpen]);

  const fail = useCallback((error: unknown, fallback: string) => {
    setBusy(false);
    setErrorMessage(error instanceof Error ? error.message : fallback);
  }, []);

  const pickFolderPath = useCallback(
    (path: string) => {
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
    [fail, finish, onCreateProjectFromPath, onSelectWorkspaceRoot, setOpen, t],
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
        pickedPath = await api.dialogs.pickFolder();
      } catch (error) {
        fail(error, t("workspace:projectPicker_unableToOpenFolderPicker"));
        return;
      }
      // Nothing picked means the person closed the picker; outside the desktop app the same call
      // opens the app's own folder browser.
      if (!pickedPath) return;
      onPicked(pickedPath);
    },
    [fail, t],
  );

  const activateRow = useCallback(
    (row: PickerRow) => {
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
          onPickPendingProject(row.pending);
          setOpen(false);
          return;
        case "useTyped":
          pickFolderPath(row.path);
          return;
        case "changeClone":
          void chooseFolderWithDialog(setCloneParent);
          return;
        case "create":
          onPickPendingProject({ root: row.path, createFolder: true });
          setOpen(false);
          return;
        case "chooseFolder":
          void chooseFolderWithDialog(pickFolderPath);
          return;
        case "addWithoutChat":
          if (row.disabled) return;
          setBusy(true);
          setErrorMessage(null);
          void onAddPendingWithoutChat()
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
      fail,
      finish,
      onAddPendingWithoutChat,
      onPickPendingProject,
      onResetToHome,
      onSelectProject,
      onSelectWorkspaceRoot,
      pickFolderPath,
      setOpen,
      t,
    ],
  );

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const count = selectableIndexes.length;
      if (count === 0) return;
      setLitIndex((current) => (current + (event.key === "ArrowDown" ? 1 : count - 1)) % count);
      return;
    }
    const lit = litRowIndex >= 0 ? rows[litRowIndex] : undefined;
    if (event.key === "Enter" && lit && !event.nativeEvent.isComposing) {
      event.preventDefault();
      activateRow(lit);
      return;
    }
    if (event.key === "Tab" && !event.shiftKey && lit?.kind === "folder" && lit.completable) {
      event.preventDefault();
      setQuery(hasTrailingPathSeparator(lit.path) ? lit.path : `${lit.path}${separator}`);
      setLitIndex(0);
    }
  };

  const canPickOtherComputer =
    readExecutionContext()?.controller.capabilities.remoteConnections === true;
  const computerChip = canPickOtherComputer ? (
    <button
      type="button"
      data-testid="new-project-computer"
      title={t("workspace:newProject_otherComputers")}
      className="inline-flex h-5 shrink-0 items-center gap-1 rounded-lg bg-foreground/5 px-2 text-ui-xs font-medium text-[var(--color-text-foreground)] transition-colors hover:bg-foreground/10 dark:bg-foreground/12 dark:hover:bg-foreground/16"
      onClick={() => {
        setOpen(false);
        requestCreateProjectDialog();
      }}
    >
      <DeviceComputerIcon className="size-3.5" aria-hidden />
      {t("workspace:newProject_thisComputer")}
    </button>
  ) : (
    <span
      data-testid="new-project-computer"
      className="inline-flex h-5 shrink-0 items-center gap-1 rounded-lg bg-foreground/5 px-2 text-ui-xs font-medium text-[var(--color-text-foreground)] dark:bg-foreground/12"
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
    const common = {
      type: "button" as const,
      role: "option" as const,
      "aria-selected": lit,
      "data-lit": lit ? "true" : undefined,
      onMouseEnter: () => {
        const position = selectableIndexes.indexOf(index);
        if (position >= 0) setLitIndex(position);
      },
      onClick: () => activateRow(row),
    };
    switch (row.kind) {
      case "project": {
        const selected = !pendingProject && selectedProject?.projectId === row.projectId;
        return (
          <button
            key={row.key}
            {...common}
            data-testid="new-project-row"
            className={cn(ROW_CLASS_NAME, lit && ROW_LIT_CLASS_NAME, selected && "bg-open-item")}
          >
            <FolderIcon className={ROW_ICON_CLASS_NAME} aria-hidden />
            <span className={cn("min-w-0 truncate", selected && "font-medium")}>{row.label}</span>
            {selected ? <CheckIcon className="ml-auto size-3.5 shrink-0" aria-hidden /> : null}
          </button>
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
            ) : (
              <span className="ml-auto" />
            )}
            {lit && row.completable ? (
              <ShortcutKbd shortcutLabel={t("workspace:newProject_tabKey")} className="shrink-0" />
            ) : null}
          </button>
        );
      }
      case "github": {
        const target = row.pending ? abbreviateHomePath(row.pending.root, homeDir) : null;
        return (
          <button
            key={row.key}
            {...common}
            disabled={row.disabledReason !== null}
            title={row.disabledReason ?? undefined}
            data-testid="new-project-github-row"
            className={cn(ROW_CLASS_NAME, lit && ROW_LIT_CLASS_NAME)}
          >
            <GitHubMarkIcon className={ROW_ICON_CLASS_NAME} aria-hidden />
            <span className="max-w-[60%] shrink-0 truncate">{row.repository}</span>
            {row.disabledReason ? (
              <span className={ROW_DETAIL_CLASS_NAME}>{row.disabledReason}</span>
            ) : (
              <span className={cn(ROW_DETAIL_CLASS_NAME, "font-mono")}>
                {t("workspace:newProject_cloneInto", { path: target ?? "" })}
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
            <PlusIcon className={ROW_ICON_CLASS_NAME} aria-hidden />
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
            data-testid="new-project-choose-folder"
            className={cn(ROW_CLASS_NAME, lit && ROW_LIT_CLASS_NAME)}
          >
            <FolderIcon className={ROW_ICON_CLASS_NAME} aria-hidden />
            <span className="min-w-0 truncate">{t("workspace:newProject_chooseFolder")}</span>
            <span className={ROW_DETAIL_CLASS_NAME}>
              {t(
                folderPickerDetailKey({
                  nativePicker: hasNativeFolderPicker(),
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
            disabled={row.disabled || busy}
            data-testid="new-project-add-without-chat"
            className={cn(ROW_CLASS_NAME, lit && ROW_LIT_CLASS_NAME)}
          >
            <PlusIcon className={ROW_ICON_CLASS_NAME} aria-hidden />
            <span className="min-w-0 truncate">
              {busy ? t("workspace:newProject_adding") : t("workspace:newProject_addWithoutChat")}
            </span>
            {row.disabled ? (
              <span className={ROW_DETAIL_CLASS_NAME}>
                {t("workspace:newProject_addWithoutChatNeedsFolder")}
              </span>
            ) : null}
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

  const triggerLabel = selectedProject?.label ?? t("workspace:projectPicker_workInProject");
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

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        {popoverTrigger}
        <PopoverPopup
          align={props.align ?? "start"}
          side={props.side ?? "bottom"}
          className="w-[440px] max-w-[calc(100vw-1rem)] [&>[data-slot=popover-viewport]]:p-0"
        >
          <div className="flex w-full min-w-0 flex-col gap-1 p-1" data-testid="new-project-picker">
            <div className="flex h-8 items-center gap-2 rounded-lg bg-[var(--color-background-control-opaque)] px-3">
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
                }}
                onKeyDown={handleKeyDown}
              />
              {computerChip}
            </div>
            <div className="flex max-h-72 flex-col overflow-y-auto" role="listbox">
              {listedRows.map((row, index) => (
                <div key={row.key} className="contents">
                  {index === 0 && projectRowCount > 0 ? (
                    <div className={GROUP_LABEL_CLASS_NAME}>
                      {t("workspace:newProject_groupProjects")}
                    </div>
                  ) : null}
                  {index === firstHistoryIndex && historyRowCount > 0 ? (
                    <div className={GROUP_LABEL_CLASS_NAME}>
                      {t("workspace:newProject_groupHistory")}
                    </div>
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
            <div className="flex flex-col pt-1">
              {actionRows.map((row, index) => renderRow(row, firstActionIndex + index))}
              {errorMessage ? (
                <div role="alert" className="px-2 py-1 text-ui-sm text-destructive">
                  {errorMessage}
                </div>
              ) : null}
            </div>
          </div>
        </PopoverPopup>
      </Popover>
      {pendingProject ? (
        <PendingProjectStrip
          cloneProgress={props.cloneProgress ?? null}
          onCancelClone={props.onCancelClone}
          onClear={onClearPendingProject}
        />
      ) : null}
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
            className="min-w-0 truncate text-ui-xs text-muted-foreground"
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
        <span className="min-w-0 truncate text-ui-xs text-muted-foreground">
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
