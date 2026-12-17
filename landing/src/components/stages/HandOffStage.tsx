// Step 02: the model menu with its provider rail, and the threads running now.

import { Icon, type IconName } from "../Icon";
import { ProviderMark, type ProviderMarkKey } from "../ProviderMark";
import { Stage, StageStars, type StageStar } from "../Stage";

const STARS: readonly StageStar[] = [
  ["M22 364l1.1 3.3L26.4 368.4l-3.3 1.1L22 372.8l-1.1-3.3L17.6 368.4l3.3-1.1Z", "0.72"],
  ["M36 402l0.8 2.4L39.2 405.2l-2.4 0.8L36 408.4l-0.8-2.4L32.8 405.2l2.4-0.8Z", "0.65"],
  ["M18 432l0.9 2.7L21.6 435.6l-2.7 0.9L18 439.2l-0.9-2.7L14.4 435.6l2.7-0.9Z", "0.70"],
  ["M456 26l1 3L460 30l-3 1L456 34l-1-3L452 30l3-1Z", "0.75"],
  ["M466 64l0.7 2.1L468.8 66.8l-2.1 0.7L466 69.6l-0.7-2.1L463.2 66.8l2.1-0.7Z", "0.64"],
];

// The provider rail of the model menu. The first provider is selected.
const RAIL: readonly { readonly provider: ProviderMarkKey; readonly title: string }[] = [
  { provider: "claudeAgent", title: "Claude Code" },
  { provider: "codex", title: "Codex" },
  { provider: "opencode", title: "OpenCode" },
  { provider: "cursor", title: "Cursor" },
  { provider: "antigravity", title: "Antigravity" },
  { provider: "grok", title: "Grok Build" },
  { provider: "pi", title: "Pi" },
  { provider: "droid", title: "Factory Droid" },
];

interface Model {
  readonly name: string;
  readonly context: string;
  readonly selected?: boolean;
}

const MODELS: readonly Model[] = [
  { name: "Opus 5.5", context: "1M", selected: true },
  { name: "Sonnet 5.5", context: "1M" },
  { name: "Haiku 5.5", context: "200K" },
];

function ModelName({ name }: { name: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <Icon name="sparkle" className="w-3 h-3 text-[#fcfcfc] shrink-0" />
      <span className="text-[13px] text-[#fcfcfc]">{name}</span>
    </div>
  );
}

function ModelCard({ model }: { model: Model }) {
  if (model.selected) {
    return (
      <div className="h-12 px-2.5 rounded-lg bg-[#2c2c2e] flex items-center justify-between gap-2">
        <div>
          <ModelName name={model.name} />
          <div className="text-[12px] text-[#8f8f8f] pl-[18px]">{model.context}</div>
        </div>
        <Icon name="check" className="w-3.5 h-3.5 text-[#fcfcfc] shrink-0" />
      </div>
    );
  }
  return (
    <div className="h-12 px-2.5 rounded-lg bg-[#242426] flex flex-col justify-center">
      <ModelName name={model.name} />
      <div className="text-[12px] text-[#8f8f8f] pl-[18px]">{model.context}</div>
    </div>
  );
}

const EFFORTS = ["Low", "Med", "High", "XHigh"] as const;

type RunState = "running" | "done" | "needs";

const STATE_ICON: Record<RunState, { name: IconName; className: string }> = {
  running: { name: "loader", className: "w-3.5 h-3.5 text-[#2b7fff] animate-spin shrink-0" },
  done: { name: "circleCheck", className: "w-3.5 h-3.5 text-[#00bc7d] shrink-0" },
  needs: { name: "shield", className: "w-3.5 h-3.5 text-[#fe9a00] shrink-0" },
};

const RUNNING_NOW: readonly {
  readonly provider: ProviderMarkKey;
  readonly title: string;
  readonly project: string;
  readonly state: RunState;
}[] = [
  { provider: "codex", title: "Speed up diff render", project: "web-app", state: "running" },
  {
    provider: "claudeAgent",
    title: "Add rate limit headers",
    project: "api-server",
    state: "running",
  },
  { provider: "opencode", title: "Migrate auth tests", project: "api-server", state: "done" },
  {
    provider: "cursor",
    title: "Fix invoice rounding",
    project: "billing-service",
    state: "running",
  },
  { provider: "droid", title: "Bump Terraform to 1.9", project: "infra", state: "needs" },
];

export function HandOffStage({ className = "" }: { className?: string }) {
  return (
    <Stage tone={2} className={`${className} p-4 sm:p-0 sm:h-[460px] flex flex-col gap-3 sm:block`}>
      <StageStars viewBox="0 0 480 460" stars={STARS} />
      {/* Main panel: the model menu */}
      <div className="relative z-10 w-full sm:w-auto sm:absolute sm:top-5 sm:left-5 sm:right-6 bg-[#1b1b1b] rounded-xl border border-[#262626] shadow-[0_8px_24px_rgba(30,20,50,0.18)] overflow-hidden">
        <div className="px-3 py-2.5 border-b border-[#262626] flex items-center gap-2 text-[#8f8f8f]">
          <Icon name="search" className="w-3.5 h-3.5 shrink-0" />
          <span className="text-[13px]">Search all agents</span>
        </div>
        <div className="flex">
          <div className="w-10 p-1.5 border-r border-[#262626] flex flex-col items-center gap-0.5 shrink-0">
            {RAIL.map(({ provider, title }, index) => (
              <span
                key={provider}
                title={title}
                className={`w-7 h-7 rounded-lg ${index === 0 ? "bg-[#2c2c2e] " : ""}inline-flex items-center justify-center ${index === 0 ? "text-[#fcfcfc]" : "text-[#8f8f8f]"}`}
              >
                <ProviderMark provider={provider} className="w-3.5 h-3.5" />
              </span>
            ))}
          </div>
          <div className="flex-1 p-2.5 flex flex-col justify-between gap-2">
            <div className="grid grid-cols-1 min-[400px]:grid-cols-2 gap-1.5">
              {MODELS.map((model) => (
                <ModelCard key={model.name} model={model} />
              ))}
            </div>
            <div className="pt-2 border-t border-[#262626] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[12px] text-[#8f8f8f]">Fast</span>
                <span className="w-7 h-4 rounded-full bg-[#242426] p-0.5 inline-flex items-center">
                  <span className="w-3 h-3 rounded-full bg-[#8f8f8f]" />
                </span>
              </div>
              <div className="flex items-center gap-0.5 bg-[#242426] p-0.5 rounded-lg text-[11px] font-medium">
                {EFFORTS.map((effort) => (
                  <span
                    key={effort}
                    className={
                      effort === "High"
                        ? "px-2 py-0.5 rounded-md bg-[#2c2c2e] text-[#fcfcfc]"
                        : "px-2 py-0.5 text-[#8f8f8f]"
                    }
                  >
                    {effort}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      {/* Floating panel: threads running now */}
      <div className="relative z-20 w-full sm:w-auto sm:absolute sm:bottom-5 sm:left-14 sm:right-4 bg-[#1b1b1b] rounded-2xl border border-[#2c2c2e] shadow-[0_16px_40px_rgba(30,20,50,0.28)] p-3">
        <div className="px-2 pb-2 flex items-center justify-between">
          <span className="text-[12px] font-medium text-[#fcfcfc]">Running now</span>
          <span className="font-mono text-[12px] text-[#8f8f8f]">5 threads</span>
        </div>
        <div className="space-y-1">
          {RUNNING_NOW.map(({ provider, title, project, state }, index) => (
            <div
              key={title}
              className={`flex h-8 px-2 rounded-lg${index === 0 ? " bg-[#242426]" : ""} items-center justify-between gap-2`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <ProviderMark provider={provider} className="w-3.5 h-3.5 text-[#8f8f8f] shrink-0" />
                <span className="text-[13px] text-[#fcfcfc] truncate">{title}</span>
                <span className="text-[12px] text-[#8f8f8f] shrink-0">{project}</span>
              </div>
              <Icon {...STATE_ICON[state]} />
            </div>
          ))}
        </div>
      </div>
    </Stage>
  );
}
