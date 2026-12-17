import type { ComponentType } from "react";
import { AddProjectStage } from "./stages/AddProjectStage";
import { HandOffStage } from "./stages/HandOffStage";
import { NeedsYouStage } from "./stages/NeedsYouStage";
import { OutcomeStage } from "./stages/OutcomeStage";
import { ArrowLink, DOCS_URL, Frame, SECTION_HEADING, TwoLineHeading } from "./ui";

interface Step {
  readonly number: string;
  readonly title: string;
  readonly body: string;
  readonly href: string;
  readonly linkLabel: string;
  /** The stage comes first in the DOM and on the left from lg up. */
  readonly stageFirst?: boolean;
  readonly Stage: ComponentType<{ className?: string }>;
}

const STEPS: readonly Step[] = [
  {
    number: "01",
    title: "Add a project",
    body: "Open any Git repository. Give each task its own managed worktree, so parallel agents stay out of each other's checkout.",
    href: `${DOCS_URL}/workflows/worktrees`,
    linkLabel: "How worktrees work",
    Stage: AddProjectStage,
  },
  {
    number: "02",
    title: "Hand off the work",
    body: "Pick the agent per thread. Claude Code, Codex and the other agent CLIs you have signed in run side by side.",
    href: "#providers",
    linkLabel: "Supported providers",
    stageFirst: true,
    Stage: HandOffStage,
  },
  {
    number: "03",
    title: "Answer what needs you",
    body: "A chat waiting on an approval or an answer shows an amber shield or question mark. One shortcut opens the next one, most urgent first.",
    href: `${DOCS_URL}/reference/keyboard-shortcuts`,
    linkLabel: "Keyboard shortcuts",
    Stage: NeedsYouStage,
  },
  {
    number: "04",
    title: "Review the outcome",
    body: "Every turn that changes files opens with its outcome: checks, files and the diff. Undo it or review it in one step.",
    href: `${DOCS_URL}/workflows/best-practices`,
    linkLabel: "Reviewing changes",
    stageFirst: true,
    Stage: OutcomeStage,
  },
];

function WorkflowStep({ step }: { step: Step }) {
  const text = (
    <div className={step.stageFirst ? "order-1 lg:order-2" : undefined}>
      <div className="font-heading heading-ws text-[28px] leading-[36px] text-[#6b6b6b]">
        {step.number}
      </div>
      <h3 className="font-heading heading-ws text-[24px] leading-[32px] sm:text-[28px] sm:leading-[36px] text-[#fcfcfc] mt-2">
        {step.title}
      </h3>
      <p className="mt-4 max-w-[480px] text-[15px] leading-[24px] text-[#8f8f8f]">{step.body}</p>
      <ArrowLink href={step.href} spaced>
        {step.linkLabel}
      </ArrowLink>
    </div>
  );
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-end">
      {step.stageFirst ? <step.Stage className="order-2 lg:order-1" /> : null}
      {text}
      {step.stageFirst ? null : <step.Stage />}
    </div>
  );
}

export function Workflow() {
  return (
    <section className="w-full border-b border-[#262626]">
      <Frame className="py-24">
        <TwoLineHeading
          className={`${SECTION_HEADING} max-w-2xl`}
          muted="From one prompt to a reviewed diff"
          strong="with several agents at once"
        />
        <div className="mt-16 space-y-20">
          {STEPS.map((step) => (
            <WorkflowStep key={step.number} step={step} />
          ))}
        </div>
      </Frame>
    </section>
  );
}
