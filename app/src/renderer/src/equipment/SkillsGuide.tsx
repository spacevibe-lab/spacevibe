import { Bot, FileText, ListChecks, ListTree, Webhook, Zap } from 'lucide-react'
import { Elsewhere, GuidePanel, Mono, Part, Pieces, Quiet, Stop, StopIcon, type GuideProps } from '../guide/Guide'

// How each agent finds and calls a skill is from its own documentation (Claude Code's and Codex's skills pages, 2026-12-28).
export function SkillsGuide({ guide, onOpen }: GuideProps) {
  return (
    <GuidePanel guide={guide} name="How skills work">
      <Part title="Example">
        <p className="text-muted-foreground">You ask Claude to write the release notes</p>
        <ol className="flex flex-col gap-1">
          <Stop icon={<StopIcon icon={ListTree} />} title="The list of skills" text="Claude knows each one by its name and description" />
          <Stop icon={<StopIcon icon={Zap} solid />} title={<Mono>release-notes</Mono>} text="It fits the task, so Claude reads the whole skill" />
          <Stop last icon={<StopIcon icon={ListChecks} />} title="The task" text="Claude follows the steps the skill gives" />
        </ol>
        <Quiet>The model chooses, so it can pass over a skill that fits. To ask for one by name, type / in Claude Code or $ in Codex.</Quiet>
      </Part>
      <Part title="Reading a row">
        <Pieces pieces={[['12', 'sessions that used it'], ['3d', 'since the last use'], ['Never', 'in no log that was read']]} />
      </Part>
      <Part title="Not on this page">
        <Elsewhere icon={Webhook} title="Hooks" text="Run each time their moment comes, chosen by no model" onOpen={() => onOpen('hooks')} />
        <Elsewhere icon={Bot} title="Subagents" text="Do a task apart and bring back the result" onOpen={() => onOpen('subagents')} />
        <Elsewhere icon={FileText} title="CLAUDE.md" text="Read in every session. A skill is read when it is needed." />
      </Part>
    </GuidePanel>
  )
}
