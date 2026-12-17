// "Everything around the agent in the same window": one wide stage from 640px
// up, three stacked crops with captions below that.

import type { ReactNode } from "react";
import { DiffLines } from "./DiffLines";
import { Icon, type IconName } from "./Icon";
import { Stage, StageStars, type StageStar } from "./Stage";
import { Frame, SECTION_HEADING, TwoLineHeading } from "./ui";

const STARS: readonly StageStar[] = [
  ["M24 36l1.2 3.6L28.8 40.8l-3.6 1.2L24 45.6l-1.2-3.6L19.2 40.8l3.6-1.2Z", "0.75"],
  ["M18 148l1 3L22 152l-3 1L18 156l-1-3L14 152l3-1Z", "0.68"],
  ["M30 340l0.9 2.7L33.6 343.6l-2.7 0.9L30 347.2l-0.9-2.7L26.4 343.6l2.7-0.9Z", "0.66"],
  ["M22 520l1.1 3.3L26.4 524.4l-3.3 1.1L22 528.8l-1.1-3.3L17.6 524.4l3.3-1.1Z", "0.72"],
  ["M340 12l0.7 2.1L342.8 14.8l-2.1 0.7L340 17.6l-0.7-2.1L337.2 14.8l2.1-0.7Z", "0.65"],
  ["M680 10l0.8 2.4L683.2 13.2l-2.4 0.8L680 16.4l-0.8-2.4L676.8 13.2l2.4-0.8Z", "0.70"],
];

type ThreadState = "needs" | "ask" | "done" | "running";

const STATE_ICON: Record<ThreadState, { name: IconName; className: string }> = {
  needs: { name: "shield", className: "w-3 h-3 text-[#fe9a00] shrink-0" },
  ask: { name: "helpCircle", className: "w-3 h-3 text-[#fe9a00] shrink-0" },
  done: { name: "circleCheck", className: "w-3 h-3 text-[#00bc7d] shrink-0" },
  running: { name: "loader", className: "w-3 h-3 text-[#2b7fff] animate-spin shrink-0" },
};

interface Thread {
  readonly title: string;
  readonly state?: ThreadState;
  readonly active?: boolean;
}

interface ThreadGroup {
  readonly project: string;
  /** The thread count in the group header; it can be higher than the rows shown. */
  readonly count: number;
  readonly threads: readonly Thread[];
}

function ThreadRow({ thread }: { thread: Thread }) {
  return (
    <div
      className={`h-7 px-2 rounded-lg${thread.active ? " bg-[#2c2c2e]" : ""} flex items-center justify-between gap-2`}
    >
      <span
        className={`text-[13px] ${thread.active ? "text-[#fcfcfc]" : "text-[#8f8f8f]"} truncate`}
      >
        {thread.title}
      </span>
      {thread.state ? <Icon {...STATE_ICON[thread.state]} /> : null}
    </div>
  );
}

function SidebarGroup({ group }: { group: ThreadGroup }) {
  return (
    <div className="space-y-1">
      <div className="px-2 text-[11px] font-medium text-[#8f8f8f] flex items-center justify-between">
        <span>{group.project}</span>
        <span className="font-mono">{group.count}</span>
      </div>
      {group.threads.map((thread) => (
        <ThreadRow key={thread.title} thread={thread} />
      ))}
    </div>
  );
}

const SPEED_UP: Thread = { title: "Speed up diff render", state: "needs", active: true };
const RECONNECT: Thread = { title: "Fix reconnect after sleep", state: "ask" };
const RATE_LIMIT: Thread = { title: "Add rate limit headers", state: "running" };
const AUTH_TESTS: Thread = { title: "Migrate auth tests", state: "done" };
const LEGACY_ROUTES: Thread = { title: "Clean up legacy routes" };

const WIDE_GROUPS: readonly ThreadGroup[] = [
  {
    project: "web-app",
    count: 4,
    threads: [
      SPEED_UP,
      RECONNECT,
      { title: "Keyboard nav in tree" },
      { title: "Virtualize large logs", state: "done" },
    ],
  },
  {
    project: "api-server",
    count: 4,
    threads: [
      RATE_LIMIT,
      AUTH_TESTS,
      { title: "Stream SSE heartbeats", state: "running" },
      LEGACY_ROUTES,
    ],
  },
  {
    project: "billing-service",
    count: 2,
    threads: [
      { title: "Fix invoice rounding", state: "running" },
      { title: "Proration edge cases" },
    ],
  },
];

const CROP_GROUPS: readonly ThreadGroup[] = [
  { project: "web-app", count: 4, threads: [SPEED_UP, RECONNECT] },
  { project: "api-server", count: 4, threads: [RATE_LIMIT, AUTH_TESTS, LEGACY_ROUTES] },
];

const TERMINAL_LINES = [
  { text: "$ bun test src/diff", className: "text-[#8f8f8f]" },
  { text: "✓ virtualizes 10k-line hunks (8ms)", className: "text-[#00bc7d]" },
  { text: "✓ batches DOM reads on scroll (4ms)", className: "text-[#00bc7d]" },
  { text: "✓ preserves collapsed state (3ms)", className: "text-[#00bc7d]" },
  { text: "✓ handles binary file headers (2ms)", className: "text-[#00bc7d]" },
  { text: "✓ reconnect after sleep (14ms)", className: "text-[#00bc7d]" },
  { text: "42 pass, 0 fail", className: "text-[#fcfcfc]" },
] as const;

function TerminalContent({
  tabsClassName,
  linesClassName,
}: {
  tabsClassName: string;
  linesClassName: string;
}) {
  return (
    <>
      <div className={`flex items-center gap-1.5 ${tabsClassName}`}>
        <span className="text-[12px] font-medium bg-[#2c2c2e] text-[#fcfcfc] px-2.5 py-1 rounded-lg">
          zsh
        </span>
        <span className="text-[12px] font-medium text-[#8f8f8f] px-2.5 py-1 rounded-lg">
          bun dev
        </span>
      </div>
      <div
        className={`font-mono text-[12px] leading-[19px] space-y-0.5 whitespace-nowrap ${linesClassName}`.trimEnd()}
      >
        {TERMINAL_LINES.map((line) => (
          <div key={line.text} className={line.className}>
            {line.text}
          </div>
        ))}
      </div>
    </>
  );
}

const DIFF_LINES = [
  "@@ -42,10 +42,14 @@",
  "const ROW_HEIGHT = 20;",
  "- const rows = hunks.flatMap(renderRow);",
  "+ const start = Math.floor(scrollTop / ROW_HEIGHT);",
  "+ const end = start + visibleCount + OVERSCAN;",
  "const slice = index.slice(start, end);",
  '- container.innerHTML = rows.join("");',
  "+ requestAnimationFrame(() => {",
  "+ patchVisibleNodes(container, slice);",
  "+ });",
  "updateSpacer(index.length * ROW_HEIGHT);",
  "return { start, end };",
  "}",
];
// The stacked crop leaves out the constant and everything after the patch call.
const CROP_DIFF_LINES = DIFF_LINES.filter((_, index) => index !== 1).slice(0, 8);

function PanelTabs() {
  return (
    <div className="px-3 pt-3 pb-2.5 flex items-center gap-1 border-b border-[#262626]">
      <span className="text-[12px] font-medium bg-[#2c2c2e] text-[#fcfcfc] px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5">
        <span>Diff</span>
        <Icon name="x" className="w-3 h-3 text-[#8f8f8f]" />
      </span>
      <span className="text-[12px] font-medium text-[#8f8f8f] px-2.5 py-1 rounded-lg">
        Explorer
      </span>
      <span className="w-6 h-6 inline-flex items-center justify-center text-[#8f8f8f] text-[13px]">
        +
      </span>
    </div>
  );
}

interface Caption {
  readonly title: string;
  readonly body: string;
  /** Position of the caption under the wide stage from lg up. */
  readonly wide: string;
}

const STATUS_CAPTION: Caption = {
  title: "Status on every row",
  body: "Needs you, running and done read from the sidebar alone, without opening a chat.",
  wide: "lg:absolute lg:top-0 lg:left-[40px] lg:w-[232px]",
};
const TERMINAL_CAPTION: Caption = {
  title: "Terminal under the chat",
  body: "Run commands next to the conversation and keep the output in view.",
  wide: "lg:absolute lg:top-0 lg:left-[296px] lg:w-[440px]",
};
const PANELS_CAPTION: Caption = {
  title: "Panels as tabs",
  body: "Open the diff, a browser or the files beside the chat and switch between them.",
  wide: "lg:absolute lg:top-0 lg:left-[788px] lg:right-0",
};
const CAPTIONS = [STATUS_CAPTION, TERMINAL_CAPTION, PANELS_CAPTION] as const;

function CaptionText({
  caption,
  headingClassName,
}: {
  caption: Caption;
  headingClassName: string;
}) {
  return (
    <>
      <h3
        className={`font-heading heading-ws text-[18px] leading-[26px] text-[#fcfcfc] ${headingClassName}`}
      >
        {caption.title}
      </h3>
      <p className="mt-2 text-[15px] leading-[24px] text-[#8f8f8f]">{caption.body}</p>
    </>
  );
}

function WideStage() {
  return (
    <Stage tone={5} className="hidden sm:block mt-14 w-full h-[620px]">
      <StageStars viewBox="0 0 1024 620" stars={STARS} />
      <div className="relative z-10 h-full">
        <div className="absolute top-6 left-5 -bottom-4 flex gap-3">
          {/* Sidebar card: thread rows under three project groups */}
          <div className="w-[244px] shrink-0 bg-[#1b1b1b] rounded-t-2xl border border-b-0 border-[#262626] shadow-[0_8px_24px_rgba(30,20,50,0.18)] p-3 space-y-3">
            {WIDE_GROUPS.map((group) => (
              <SidebarGroup key={group.project} group={group} />
            ))}
          </div>
          {/* Main column: top bar, chat and terminal strip */}
          <div className="w-[480px] shrink-0 bg-[#131313] rounded-t-2xl border border-b-0 border-[#262626] shadow-[0_8px_24px_rgba(30,20,50,0.18)] flex flex-col overflow-hidden">
            <div className="h-11 px-4 border-b border-[#262626] flex items-center justify-between gap-3 shrink-0">
              <span className="text-[13px] font-medium text-[#fcfcfc] truncate">
                Speed up diff render
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="h-7 rounded-[10px] bg-[#242426] inline-flex items-center text-[12px] font-medium text-[#fcfcfc]">
                  <span className="px-2.5">Commit</span>
                  <span className="w-px h-3.5 bg-[#262626]" />
                  <span className="px-1.5 text-[#8f8f8f] inline-flex items-center">
                    <Icon name="chevronDown" className="w-3.5 h-3.5" />
                  </span>
                </span>
                <span className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-[#8f8f8f]">
                  <Icon name="terminal" className="w-3.5 h-3.5" />
                </span>
                <span className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-[#8f8f8f]">
                  <Icon name="panelRight" className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
            <div className="p-4 space-y-3 flex-1">
              <div className="flex justify-end">
                <div className="bg-[#242426] rounded-2xl px-4 py-2 text-[13px] leading-[20px] text-[#fcfcfc] max-w-[320px]">
                  The diff view freezes on big pull requests
                </div>
              </div>
              <div className="space-y-1.5 px-1">
                <ChatWorkRow icon="fileText">
                  <span>Read 4 files</span>
                </ChatWorkRow>
                <ChatWorkRow icon="pencil">
                  <span>
                    Edited <span className="font-mono text-[#fcfcfc]">src/diff/virtualize.ts</span>{" "}
                    <span className="font-mono text-[#34d058]">+38</span>{" "}
                    <span className="font-mono text-[#f47067]">−12</span>
                  </span>
                </ChatWorkRow>
                <ChatWorkRow icon="terminal">
                  <span>
                    Ran <span className="font-mono text-[#fcfcfc]">bun test src/diff</span> (42
                    pass)
                  </span>
                </ChatWorkRow>
              </div>
              <div className="bg-[#1b1b1b] rounded-2xl border border-[#262626] px-4 py-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Icon name="circleCheck" className="w-4 h-4 text-[#00bc7d] shrink-0" />
                  <span className="text-[13px] font-medium text-[#fcfcfc]">Changed 3 files</span>
                  <span className="font-mono text-[12px]">
                    <span className="text-[#34d058]">+48</span>{" "}
                    <span className="text-[#f47067]">−12</span>
                  </span>
                </div>
                <span className="text-[12px] text-[#8f8f8f]">1m 48s</span>
              </div>
            </div>
            <div className="bg-[#171717] border-t border-[#262626] px-4 pt-3 pb-8 shrink-0">
              <TerminalContent tabsClassName="pb-2" linesClassName="" />
            </div>
          </div>
          {/* Right panel card: the Diff tab */}
          <div className="w-[340px] shrink-0 bg-[#1b1b1b] rounded-t-2xl border border-b-0 border-[#2c2c2e] shadow-[0_16px_40px_rgba(30,20,50,0.28)] flex flex-col overflow-hidden">
            <PanelTabs />
            <div className="p-3.5 overflow-hidden">
              <div className="font-mono text-[12px] text-[#8f8f8f] mb-2 truncate">
                src/diff/virtualize.ts
              </div>
              <div className="font-mono text-[12px] leading-[19px] space-y-0.5 whitespace-nowrap overflow-hidden">
                <DiffLines lines={DIFF_LINES} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </Stage>
  );
}

function ChatWorkRow({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-[12px] text-[#8f8f8f]">
      <Icon name={icon} className="w-3.5 h-3.5 shrink-0" />
      {children}
    </div>
  );
}

function StackedCrops() {
  return (
    <div className="sm:hidden mt-12 space-y-10">
      {/* 1. Sidebar rows */}
      <div>
        <Stage tone={5} className="p-4">
          <div className="relative z-10 bg-[#1b1b1b] rounded-xl border border-[#262626] shadow-[0_8px_24px_rgba(30,20,50,0.18)] p-3 space-y-2.5">
            {CROP_GROUPS.map((group) => (
              <SidebarGroup key={group.project} group={group} />
            ))}
          </div>
        </Stage>
        <CaptionText caption={STATUS_CAPTION} headingClassName="mt-4" />
      </div>
      {/* 2. Terminal strip */}
      <div>
        <Stage tone={2} className="p-4">
          <div className="relative z-10 bg-[#171717] rounded-xl border border-[#262626] shadow-[0_8px_24px_rgba(30,20,50,0.18)] p-3.5">
            <TerminalContent tabsClassName="pb-2.5" linesClassName="overflow-hidden" />
          </div>
        </Stage>
        <CaptionText caption={TERMINAL_CAPTION} headingClassName="mt-4" />
      </div>
      {/* 3. Right panel */}
      <div>
        <Stage tone={1} className="p-4">
          <div className="relative z-10 bg-[#1b1b1b] rounded-xl border border-[#262626] shadow-[0_8px_24px_rgba(30,20,50,0.18)] overflow-hidden">
            <PanelTabs />
            <div className="p-3.5">
              <div className="font-mono text-[12px] text-[#8f8f8f] mb-2">
                src/diff/virtualize.ts
              </div>
              <div className="font-mono text-[12px] leading-[19px] space-y-0.5 whitespace-nowrap overflow-hidden">
                <DiffLines lines={CROP_DIFF_LINES} />
              </div>
            </div>
          </div>
        </Stage>
        <CaptionText caption={PANELS_CAPTION} headingClassName="mt-4" />
      </div>
    </div>
  );
}

export function SameWindow() {
  return (
    <section className="w-full border-b border-[#262626]">
      <Frame className="py-24">
        <TwoLineHeading
          className={`${SECTION_HEADING} max-w-2xl`}
          muted="Everything around the agent"
          strong="in the same window"
        />
        <WideStage />
        {/* Three leader lines and captions (640px and up) */}
        <div className="hidden sm:grid grid-cols-1 gap-8 lg:block lg:relative lg:h-[184px]">
          {CAPTIONS.map((caption) => (
            <div key={caption.title} className={caption.wide}>
              <div className="hidden lg:block w-px h-8 bg-[#262626]" />
              <CaptionText caption={caption} headingClassName="mt-6 lg:mt-3" />
            </div>
          ))}
        </div>
        <StackedCrops />
      </Frame>
    </section>
  );
}
