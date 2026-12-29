import { Activity, Bot, MessageSquareText, Search, Zap } from 'lucide-react'
import { Elsewhere, GuidePanel, Mono, Part, Pieces, Quiet, Stop, StopIcon, type GuideProps } from '../guide/Guide'

// Who starts a subagent differs by agent (Claude Code's and Codex's subagents pages, 2026-12-28).
export function SubagentsGuide({ guide, onOpen }: GuideProps) {
  return (
    <GuidePanel guide={guide} name="How subagents work">
      <Part title="Example">
        <p className="text-muted-foreground">You ask Claude why the build fails</p>
        <ol className="flex flex-col gap-1">
          <Stop icon={<StopIcon icon={Search} />} title="Claude looks for help" text="It goes by the description of each subagent" />
          <Stop icon={<StopIcon icon={Bot} solid />} title={<Mono>log-reader</Mono>} text="Reads the long logs in a context of its own" />
          <Stop last icon={<StopIcon icon={MessageSquareText} />} title="The result" text="Only this comes back, so your session stays short" />
        </ol>
        <Quiet>Claude can hand over a task by itself. Codex does it when you ask, or when an instruction or a skill says so.</Quiet>
      </Part>
      <Part title="Reading a row">
        <Pieces pieces={[['12', 'sessions that used it'], ['3d', 'since the last use'], ['Never', 'in no log that was read']]} />
      </Part>
      <Part title="Not on this page">
        <Elsewhere icon={Zap} title="Skills" text="Steps the agent reads and follows itself" onOpen={() => onOpen('skills')} />
        <Elsewhere icon={Activity} title="Activity" text="The sessions open now. A subagent is part of its session." onOpen={() => onOpen('activity')} />
      </Part>
    </GuidePanel>
  )
}
