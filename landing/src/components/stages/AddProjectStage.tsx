// Step 01: the project list and the composer with a new worktree.

import { Icon } from "../Icon";
import { Stage, StageStars, type StageStar } from "../Stage";

const STARS: readonly StageStar[] = [
  ["M440 24l1.2 3.8L445 29l-3.8 1.2L440 34l-1.2-3.8L435 29l3.8-1.2Z", "0.75"],
  ["M412 62l0.8 2.4L415.2 65.2l-2.4 0.8L412 68.4l-0.8-2.4L408.8 65.2l2.4-0.8Z", "0.65"],
  ["M456 88l1 3L460 92l-3 1L456 96l-1-3L452 92l3-1Z", "0.70"],
  ["M26 376l1.1 3.3L30.4 380.4l-3.3 1.1L26 384.8l-1.1-3.3L21.6 380.4l3.3-1.1Z", "0.72"],
  ["M448 394l1 3L452 398l-3 1L448 402l-1-3L444 398l3-1Z", "0.68"],
];

interface Project {
  readonly name: string;
  readonly branch: string;
  readonly count: number;
  readonly active?: boolean;
  /** Hidden below 640px, where the stage stacks. */
  readonly desktopOnly?: boolean;
}

const PROJECTS: readonly Project[] = [
  { name: "web-app", branch: "main", count: 4 },
  { name: "api-server", branch: "feat/rate-limit", count: 3, active: true },
  { name: "mobile", branch: "main", count: 2 },
  { name: "design-system", branch: "main", count: 1 },
  { name: "docs", branch: "main", count: 0, desktopOnly: true },
  { name: "infra", branch: "chore/terraform-1.9", count: 2, desktopOnly: true },
  { name: "billing-service", branch: "fix/invoice-rounding", count: 1, desktopOnly: true },
  { name: "cli", branch: "main", count: 0, desktopOnly: true },
];

function ProjectRow({ project }: { project: Project }) {
  const layout = project.desktopOnly ? "hidden sm:flex" : "flex";
  const fill = project.active ? " bg-[#2c2c2e]" : "";
  const tone = project.active ? "text-[#fcfcfc]" : "text-[#8f8f8f]";
  return (
    <div className={`${layout} h-7 px-2 rounded-lg${fill} items-center justify-between gap-2`}>
      <div className="flex items-center gap-2 min-w-0">
        <Icon name="folder" className={`w-3.5 h-3.5 ${tone} shrink-0`} />
        <span className="text-[13px] font-medium text-[#fcfcfc] truncate">{project.name}</span>
        <span className="font-mono text-[12px] text-[#8f8f8f] truncate">{project.branch}</span>
      </div>
      <span className={`font-mono text-[12px] ${tone} shrink-0`}>{project.count}</span>
    </div>
  );
}

const CONTEXT_TILES = [
  {
    icon: "folder",
    label: "api-server",
    tile: "bg-[#242426] text-[#fcfcfc]",
    iconTone: "text-[#8f8f8f]",
  },
  {
    icon: "gitBranch",
    label: "main",
    tile: "bg-[#242426] text-[#fcfcfc]",
    iconTone: "text-[#8f8f8f]",
  },
  { icon: "gitFork", label: "New worktree", tile: "bg-[#33212a] text-[#f08cc0]", iconTone: "" },
] as const;

export function AddProjectStage({ className = "" }: { className?: string }) {
  return (
    <Stage tone={1} className={`${className} p-4 sm:p-0 sm:h-[460px] flex flex-col gap-3 sm:block`}>
      <StageStars viewBox="0 0 480 460" stars={STARS} />
      {/* Main panel: the project list */}
      <div className="relative z-10 w-full sm:w-[348px] sm:absolute sm:top-[35px] sm:left-5 bg-[#1b1b1b] rounded-2xl border border-[#262626] shadow-[0_8px_24px_rgba(30,20,50,0.18)] p-3 space-y-1">
        {PROJECTS.map((project) => (
          <ProjectRow key={project.name} project={project} />
        ))}
      </div>
      {/* Floating panel: composer and context tiles */}
      <div className="relative z-20 w-full sm:w-auto sm:absolute sm:top-[191px] sm:left-10 sm:right-5 bg-[#1b1b1b] rounded-2xl border border-[#2c2c2e] shadow-[0_16px_40px_rgba(30,20,50,0.28)] p-4">
        <div className="font-heading text-[18px] leading-[26px] text-[#fcfcfc] mb-3">
          What are we building?
        </div>
        <div className="bg-[#171717] rounded-xl border border-[#262626] p-3">
          <div className="text-[13px] leading-[20px] text-[#8f8f8f] min-h-[40px]">
            Ask for a change, a review or an answer
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-[#242426] inline-flex items-center justify-center text-[#8f8f8f] shrink-0">
                <Icon name="plus" className="w-3.5 h-3.5" />
              </span>
              <span className="h-7 px-2.5 rounded-lg bg-[#242426] inline-flex items-center gap-1.5 min-w-0 whitespace-nowrap">
                <Icon name="sparkle" className="w-3 h-3 text-[#fcfcfc] shrink-0" />
                <span className="text-[12px] font-medium text-[#fcfcfc] truncate">Opus 5.5</span>
                <span className="px-1.5 py-0.5 rounded bg-[#2c2c2e] text-[11px] font-medium text-[#8f8f8f] shrink-0">
                  High
                </span>
              </span>
              <span className="hidden sm:inline-flex w-7 h-7 rounded-lg bg-[#242426] items-center justify-center text-[#8f8f8f] shrink-0">
                <Icon name="lock" className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="w-7 h-7 inline-flex items-center justify-center text-[#8f8f8f]">
                <Icon name="mic" className="w-4 h-4" />
              </span>
              <span className="w-8 h-8 rounded-lg bg-[#c42878] inline-flex items-center justify-center text-[#ffffff]">
                <Icon name="arrowUp" className="w-4 h-4" />
              </span>
            </div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {CONTEXT_TILES.map((tile) => (
            <span
              key={tile.label}
              className={`h-7 px-2.5 rounded-lg ${tile.tile} inline-flex items-center gap-1.5 text-[12px] font-medium whitespace-nowrap`}
            >
              <Icon
                name={tile.icon}
                className={["w-3 h-3", tile.iconTone, "shrink-0"].filter(Boolean).join(" ")}
              />
              <span>{tile.label}</span>
            </span>
          ))}
        </div>
      </div>
    </Stage>
  );
}
