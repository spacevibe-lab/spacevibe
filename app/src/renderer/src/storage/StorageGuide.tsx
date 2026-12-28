import { Bot, Lock, MousePointerClick, Trash2, Undo2, Zap } from 'lucide-react'
import { Elsewhere, GuidePanel, Part, Pieces, Quiet, Stop, StopIcon, type GuideProps } from '../guide/Guide'

// What the loss of a log costs is from Claude Code's own table (its .claude directory page, 2026-12-28).
export function StorageGuide({ guide, onOpen }: GuideProps) {
  return (
    <GuidePanel guide={guide} name="How Storage works">
      <Part title="Example">
        <p className="text-muted-foreground">You want the space of Claude Code's old logs back</p>
        <ol className="flex flex-col gap-1">
          <Stop icon={<StopIcon icon={MousePointerClick} />} title="You pick 90 days" text="Nothing is picked until you do" />
          <Stop icon={<StopIcon icon={Lock} />} title="What is in use stays" text="While a session is running, all logs of that agent" />
          <Stop icon={<StopIcon icon={Trash2} solid />} title="The rest goes to the Trash" text="The space is free once you empty it" />
          <Stop last icon={<StopIcon icon={Undo2} />} title="Undo" text="In Settings, Changes. It needs the files still in the Trash." />
        </ol>
        <Quiet>You cannot resume a session in Claude Code once its log has moved. The usage counts stay.</Quiet>
      </Part>
      <Part title="Reading a row">
        <Pieces pieces={[['90 days', 'logs older than'], ['1.2 GB', 'what would move']]} />
      </Part>
      <Part title="Not on this page">
        <Elsewhere icon={Zap} title="Skills" text="Never ran lists the ones no session used" onOpen={() => onOpen('skills')} />
        <Elsewhere icon={Bot} title="Subagents" text="The same for subagents" onOpen={() => onOpen('subagents')} />
      </Part>
    </GuidePanel>
  )
}
