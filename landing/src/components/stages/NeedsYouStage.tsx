// Step 03: a chat paused on an approval, and the "Needs you" inbox.

import type { ReactNode } from "react";
import { Icon, type IconName } from "../Icon";
import { Stage, StageStars, type StageStar } from "../Stage";

const STARS: readonly StageStar[] = [
  ["M18 490l1.1 3.3L22.4 494.4l-3.3 1.1L18 498.8l-1.1-3.3L13.6 494.4l3.3-1.1Z", "0.72"],
  ["M462 496l1 3L466 500l-3 1L462 504l-1-3L458 500l3-1Z", "0.70"],
  ["M468 230l0.8 2.4L471.2 233.2l-2.4 0.8L468 236.4l-0.8-2.4L464.8 233.2l2.4-0.8Z", "0.65"],
  ["M14 380l0.8 2.4L17.2 383.2l-2.4 0.8L14 386.4l-0.8-2.4L10.8 383.2l2.4-0.8Z", "0.66"],
  ["M468 420l0.9 2.7L471.6 423.6l-2.7 0.9L468 427.2l-0.9-2.7L464.4 423.6l2.7-0.9Z", "0.74"],
];

const APPROVAL_OPTIONS = [
  { title: "Approve once", hint: "Allow just this request" },
  { title: "Always allow this session", hint: "Don't ask again this session" },
  { title: "Decline", hint: "Reject and let the agent continue" },
  { title: "Cancel turn", hint: "Stop the current turn" },
] as const;

const INBOX: readonly {
  readonly icon: IconName;
  readonly title: string;
  readonly detail: string;
}[] = [
  { icon: "shield", title: "Add rate limit headers", detail: "api-server · Approve this command?" },
  { icon: "shield", title: "Bump Terraform to 1.9", detail: "infra · Approve this file change?" },
  {
    icon: "helpCircle",
    title: "Fix reconnect after sleep",
    detail: "web-app · Which retry limit?",
  },
];

function WorkRow({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-[12px] text-[#3a3644]">
      <Icon name={icon} className="w-3.5 h-3.5 shrink-0" />
      {children}
    </div>
  );
}

export function NeedsYouStage({ className = "" }: { className?: string }) {
  return (
    <Stage tone={3} className={`${className} p-4 sm:p-0 sm:h-[560px] flex flex-col gap-3 sm:block`}>
      <StageStars viewBox="0 0 480 560" stars={STARS} />
      {/* Main panel: the chat transcript for "Add rate limit headers" */}
      <div className="relative z-10 w-full sm:w-auto sm:absolute sm:top-[26px] sm:left-5 sm:right-6">
        <div className="space-y-1.5 px-1">
          <WorkRow icon="fileText">
            <span>Read 6 files</span>
          </WorkRow>
          <WorkRow icon="search">
            <span>
              Searched for <span className="font-mono text-[#131313]">rateLimit</span> in{" "}
              <span className="font-mono">src</span>
            </span>
          </WorkRow>
          <WorkRow icon="pencil">
            <span>
              Edited <span className="font-mono text-[#131313]">src/middleware/limit.ts</span>{" "}
              <span className="font-mono text-[#0d6e32]">+42</span>{" "}
              <span className="font-mono text-[#a3201d]">−3</span>
            </span>
          </WorkRow>
          <WorkRow icon="terminal">
            <span>
              Ran <span className="font-mono text-[#131313]">bun run lint</span> (0 problems)
            </span>
          </WorkRow>
        </div>
        <p className="mt-3 text-[13px] leading-[20px] text-[#2a2733] px-1">
          I&apos;ve added the sliding-window rate limit headers to the API middleware. The build
          needs to run before I verify the bundle.
        </p>
        {/* Approval card */}
        <div className="mt-3 sm:mt-0 sm:absolute sm:top-[208px] sm:left-0 sm:right-0 bg-[#1b1b1b] rounded-2xl border border-[#262626] shadow-[0_8px_24px_rgba(30,20,50,0.18)] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Icon name="shield" className="w-3 h-3 text-[#fe9a00] shrink-0" />
              <span className="text-[13px] font-medium text-[#fcfcfc]">Approve this command?</span>
              <span className="text-[12px] text-[#8f8f8f]">Bash</span>
            </div>
            <span className="text-[12px] text-[#8f8f8f] shrink-0">1/1</span>
          </div>
          <div className="mt-2.5 bg-[#242426] rounded-lg px-3 py-2 font-mono text-[12px] text-[#fcfcfc]">
            bun run build
          </div>
          <div className="mt-2.5 space-y-1.5">
            {APPROVAL_OPTIONS.map((option, index) => (
              <div
                key={option.title}
                className={`min-h-[38px] py-1.5 px-2.5 rounded-lg${index === 0 ? " bg-[#2c2c2e]" : ""} flex items-center gap-3`}
              >
                <span className="w-5 h-5 rounded bg-[#242426] font-mono text-[11px] text-[#8f8f8f] inline-flex items-center justify-center shrink-0">
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <div className="text-[13px] leading-[16px] text-[#fcfcfc]">{option.title}</div>
                  <div className="text-[12px] leading-[15px] text-[#8f8f8f]">{option.hint}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      {/* Floating panel: the "Needs you" inbox */}
      <div className="relative z-20 w-full sm:w-[272px] sm:absolute sm:top-[22px] sm:right-4 bg-[#1b1b1b] rounded-xl border border-[#2c2c2e] shadow-[0_16px_40px_rgba(30,20,50,0.28)] p-3">
        <div className="px-1.5 pb-2 flex items-center justify-between">
          <span className="text-[12px] font-medium text-[#fcfcfc]">Needs you</span>
          <span className="font-mono text-[12px] text-[#fe9a00]">3</span>
        </div>
        <div className="space-y-1">
          {INBOX.map((item, index) => (
            <div
              key={item.title}
              className={`px-2 py-1.5 rounded-lg${index === 0 ? " bg-[#2c2c2e]" : ""} flex items-start gap-2`}
            >
              <Icon name={item.icon} className="w-3.5 h-3.5 text-[#fe9a00] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-[13px] leading-[18px] text-[#fcfcfc] truncate">
                  {item.title}
                </div>
                <div className="text-[12px] leading-[16px] text-[#8f8f8f] truncate">
                  {item.detail}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Stage>
  );
}
