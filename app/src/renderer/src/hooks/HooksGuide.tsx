import { FilePen, Scale, Webhook, Zap } from 'lucide-react'
import { Elsewhere, GuidePanel, Mono, Part, Pieces, Quiet, Stop, StopIcon, type GuideProps } from '../guide/Guide'

export function HooksGuide({ guide, onOpen }: GuideProps) {
  return (
    <GuidePanel guide={guide} name="How hooks work">
      <Part title="Example">
        <p className="text-muted-foreground">The agent is about to edit <Mono className="text-foreground">app.ts</Mono></p>
        <ol className="flex flex-col gap-1">
          <Stop icon={<StopIcon icon={Webhook} solid />} title={<Mono>PreToolUse</Mono>} text="Your script checks the file, and can block the edit" />
          <Stop icon={<StopIcon icon={FilePen} />} title="The edit" text="Happens if nothing blocked it" />
          <Stop icon={<StopIcon icon={Webhook} solid />} title={<Mono>PostToolUse</Mono>} text="A formatter tidies the file" />
          <Stop last icon={<StopIcon icon={Webhook} solid />} title={<Mono>Stop</Mono>} text="The reply is done, and you get a notification" />
        </ol>
        <Quiet>The agent runs a hook each time its moment comes. The model does not choose it.</Quiet>
      </Part>
      <Part title="Reading a hook">
        <Pieces pieces={[['PreToolUse', 'when'], ['Edit|Write', 'which tools'], ['check.sh', 'what runs']]} />
      </Part>
      <Part title="Not on this page">
        <Elsewhere icon={Scale} title="Rules" text="Allow, ask or deny, with no script to write" onOpen={() => onOpen('rules')} />
        <Elsewhere icon={Zap} title="Skills" text="Steps the model reads and follows itself" onOpen={() => onOpen('skills')} />
      </Part>
    </GuidePanel>
  )
}
