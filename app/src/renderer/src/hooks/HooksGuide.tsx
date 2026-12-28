import { FilePen, Scale, Webhook, Zap } from 'lucide-react'
import { Elsewhere, GuidePanel, Mono, Part, Pieces, Quiet, Stop, type GuideState } from '../guide/Guide'
import type { PageKey } from '../pages'

const HookTile = () => (
  <span className="grid size-6 place-items-center rounded-md bg-foreground text-background">
    <Webhook className="size-3.5" strokeWidth={1.75} />
  </span>
)

export function HooksGuide({ guide, onOpen }: { guide: GuideState; onOpen: (page: PageKey) => void }) {
  return (
    <GuidePanel guide={guide} name="How hooks work">
      <Part title="Example">
        <p className="text-muted-foreground">The agent is about to edit <Mono className="text-foreground">app.ts</Mono></p>
        <ol className="flex flex-col gap-1">
          <Stop icon={<HookTile />} title={<Mono>PreToolUse</Mono>} text="Your script checks the file, and can block the edit" />
          <Stop icon={<FilePen className="size-3.5 text-muted-foreground" strokeWidth={1.75} />} title="The edit" text="Happens if nothing blocked it" />
          <Stop icon={<HookTile />} title={<Mono>PostToolUse</Mono>} text="A formatter tidies the file" />
          <Stop last icon={<HookTile />} title={<Mono>Stop</Mono>} text="The reply is done, and you get a notification" />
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
