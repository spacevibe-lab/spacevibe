import { Archive, HardDrive, History, Scale, Terminal, Undo2 } from 'lucide-react'
import { Elsewhere, GuidePanel, Part, Pieces, Quiet, Stop, StopIcon, type GuideProps } from '../guide/Guide'

export function SettingsGuide({ guide, onOpen }: GuideProps) {
  return (
    <GuidePanel guide={guide} name="How changes and Undo work">
      <Part title="Example">
        <p className="text-muted-foreground">You removed a hook last week and want it back</p>
        <ol className="flex flex-col gap-1">
          <Stop icon={<StopIcon icon={Archive} />} title="Before the change" text="SpaceVibe kept a copy of what it was about to change" />
          <Stop icon={<StopIcon icon={History} solid />} title="Changes" text="Lists it here, for 30 days or 200 changes" />
          <Stop last icon={<StopIcon icon={Undo2} />} title="Undo" text="Puts the hook back" />
        </ol>
        <Quiet>SpaceVibe can refuse an Undo when the file was edited after the change, so that it does not overwrite that edit.</Quiet>
      </Part>
      <Part title="Reading a change">
        <Pieces pieces={[['Removed', 'what was done'], ['7d', 'how long ago'], ['Undone', 'already put back']]} />
      </Part>
      <Part title="Not on this page">
        <Elsewhere icon={Terminal} title="Agents" text="Turn an agent on or off in SpaceVibe" onOpen={() => onOpen('agents')} />
        <Elsewhere icon={Scale} title="Rules" text="What Claude Code may do alone" onOpen={() => onOpen('rules')} />
        <Elsewhere icon={HardDrive} title="Storage" text="Move old logs and caches to the Trash" onOpen={() => onOpen('storage')} />
      </Part>
    </GuidePanel>
  )
}
