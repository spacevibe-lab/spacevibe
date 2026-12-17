// Step 04: the outcome card of a finished turn and a diff popover.

import { DiffLines, DiffStat } from "../DiffLines";
import { Icon } from "../Icon";
import { Stage, StageStars, type StageStar } from "../Stage";

const STARS: readonly StageStar[] = [
  ["M16 410l1.1 3.3L20.4 414.4l-3.3 1.1L16 418.8l-1.1-3.3L11.6 414.4l3.3-1.1Z", "0.72"],
  ["M28 456l0.8 2.4L31.2 459.2l-2.4 0.8L28 462.4l-0.8-2.4L24.8 459.2l2.4-0.8Z", "0.65"],
  ["M14 510l0.9 2.7L17.6 513.6l-2.7 0.9L14 517.2l-0.9-2.7L10.4 513.6l2.7-0.9Z", "0.70"],
  ["M462 18l1 3L466 22l-3 1L462 26l-1-3L458 22l3-1Z", "0.75"],
  ["M464 260l0.8 2.4L467.2 263.2l-2.4 0.8L464 266.4l-0.8-2.4L460.8 263.2l2.4-0.8Z", "0.68"],
];

const FILES: readonly {
  readonly path: string;
  readonly added: number;
  readonly removed: number;
  /** Hidden below 640px, where the stage stacks. */
  readonly desktopOnly?: boolean;
}[] = [
  { path: "src/ws/reconnect.ts", added: 31, removed: 9 },
  { path: "src/ws/session.ts", added: 6, removed: 3 },
  { path: "src/ws/heartbeat.ts", added: 58, removed: 12 },
  { path: "src/ws/backoff.ts", added: 44, removed: 0 },
  { path: "src/ws/reconnect.test.ts", added: 47, removed: 11, desktopOnly: true },
  { path: "src/ws/session.test.ts", added: 22, removed: 18, desktopOnly: true },
  { path: "docs/websocket.md", added: 6, removed: 5, desktopOnly: true },
];

const CHECKS = ["bun run test", "bun run typecheck", "bun run lint", "bun run build"] as const;

const HEARTBEAT_DIFF = [
  "@@ -18,9 +18,12 @@",
  "- const PING_MS = 30000;",
  "+ const PING_MS = 15000;",
  "+ const PONG_TIMEOUT = 5000;",
  "let lastPong = Date.now();",
  "- if (now - lastPong > PING_MS) {",
  "+ if (now - lastPong > PING_MS + PONG_TIMEOUT) {",
  '+ metrics.increment("ws.heartbeat_miss");',
  'socket.close(4000, "heartbeat timeout");',
];

export function OutcomeStage({ className = "" }: { className?: string }) {
  return (
    <Stage tone={4} className={`${className} p-4 sm:p-0 sm:h-[560px]`}>
      <StageStars viewBox="0 0 480 560" stars={STARS} />
      <div className="relative z-10 w-full sm:w-auto sm:absolute sm:top-5 sm:left-5 sm:right-5 flex flex-col gap-3 sm:gap-4">
        {/* Main panel: the outcome card */}
        <div className="bg-[#1b1b1b] rounded-2xl border border-[#262626] shadow-[0_8px_24px_rgba(30,20,50,0.18)] p-4">
          <div className="h-7 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Icon name="circleCheck" className="w-4 h-4 text-[#00bc7d] shrink-0" />
              <span className="text-[15px] font-medium text-[#fcfcfc] truncate">
                Changed 7 files
              </span>
              <span className="font-mono text-[12px] whitespace-nowrap shrink-0">
                <DiffStat added={214} removed={58} />
              </span>
            </div>
            <span className="text-[12px] text-[#8f8f8f] whitespace-nowrap shrink-0">4m 52s</span>
          </div>
          <div className="mt-2 space-y-0.5 font-mono text-[12px]">
            {FILES.map((file) => (
              <div
                key={file.path}
                className={`${file.desktopOnly ? "hidden sm:flex" : "flex"} h-[26px] items-center justify-between gap-4`}
              >
                <span className="text-[#fcfcfc] truncate">{file.path}</span>
                <span className="whitespace-nowrap shrink-0 text-right">
                  <DiffStat added={file.added} removed={file.removed} />
                </span>
              </div>
            ))}
          </div>
          {/* Checks on their own row */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {CHECKS.map((check) => (
              <span
                key={check}
                className="h-7 px-2.5 rounded-lg bg-[#242426] font-mono text-[12px] text-[#fcfcfc] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Icon name="check" className="w-3 h-3 text-[#00bc7d] shrink-0" />
                <span>{check}</span>
              </span>
            ))}
          </div>
          {/* Undo and Review, right-aligned */}
          <div className="mt-3 pt-2.5 border-t border-[#262626] flex items-center justify-end gap-2">
            <span className="h-7 px-2.5 text-[13px] font-medium text-[#8f8f8f] inline-flex items-center">
              Undo
            </span>
            <span className="h-7 px-3 rounded-[10px] bg-[#33212a] text-[#f08cc0] text-[13px] font-medium inline-flex items-center">
              Review
            </span>
          </div>
        </div>
        {/* Floating panel: diff popover for src/ws/heartbeat.ts */}
        <div className="sm:ml-9 sm:-mr-1 bg-[#1b1b1b] rounded-xl border border-[#2c2c2e] shadow-[0_16px_40px_rgba(30,20,50,0.28)] overflow-hidden">
          <div className="px-3 py-2 border-b border-[#262626] flex items-center justify-between gap-2">
            <span className="font-mono text-[12px] text-[#fcfcfc] truncate">
              src/ws/heartbeat.ts
            </span>
            <span className="font-mono text-[12px] whitespace-nowrap shrink-0">
              <DiffStat added={58} removed={12} />
            </span>
          </div>
          <div className="p-3 font-mono text-[12px] leading-[19px] space-y-0.5 whitespace-nowrap overflow-hidden">
            <DiffLines lines={HEARTBEAT_DIFF} />
          </div>
        </div>
      </div>
    </Stage>
  );
}
