import { BookOpen, EyeOff, SquareTerminal, ToggleLeft, Zap } from 'lucide-react'
import { Elsewhere, GuidePanel, Part, Pieces, Quiet, Stop, StopIcon, type GuideProps } from '../guide/Guide'

export function AgentsGuide({ guide, onOpen }: GuideProps) {
  return (
    <GuidePanel guide={guide} name="How the Agents page works">
      <Part title="Example">
        <p className="text-muted-foreground">You no longer use Codex and turn it off</p>
        <ol className="flex flex-col gap-1">
          <Stop icon={<StopIcon icon={ToggleLeft} solid />} title="The switch" text="One for each agent SpaceVibe reads" />
          <Stop icon={<StopIcon icon={EyeOff} />} title="The other pages" text="Codex leaves every list and every comparison" />
          <Stop last icon={<StopIcon icon={SquareTerminal} />} title="Codex itself" text="Works as before: none of its files change" />
        </ol>
        <Quiet>Turn it on again at any time, and every page shows it again.</Quiet>
      </Part>
      <Part title="Reading a figure">
        <Pieces pieces={[['12', 'a click opens its page'], ['12+', 'some files unread'], ['?', 'not known']]} />
      </Part>
      <Part title="Not on this page">
        <Elsewhere icon={BookOpen} title="How Agents Work" text="What an agent does with a task, step by step" onOpen={() => onOpen('how')} />
        <Elsewhere icon={Zap} title="Skills" text="Where you give one agent what another has" onOpen={() => onOpen('skills')} />
      </Part>
    </GuidePanel>
  )
}
