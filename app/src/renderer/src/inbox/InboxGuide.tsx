import { Activity, Check, ChevronRight, FileX, Plug, Trash2 } from 'lucide-react'
import { KindKey } from '@/components/kind-tile'
import { Elsewhere, GuidePanel, Mono, Part, Pieces, Quiet, Stop, StopIcon, type GuideProps } from '../guide/Guide'

export function InboxGuide({ guide, onOpen }: GuideProps) {
  return (
    <GuidePanel guide={guide} name="How the Inbox works">
      <Part title="Example">
        <p className="text-muted-foreground">A hook calls <Mono className="text-foreground">check.sh</Mono>, and that file is gone</p>
        <ol className="flex flex-col gap-1">
          <Stop icon={<StopIcon icon={FileX} solid />} title="It is listed here" text="Once, however many hooks call that script" />
          <Stop icon={<StopIcon icon={ChevronRight} />} title="Open it" text="A click on a finding shows where it comes from" />
          <Stop icon={<StopIcon icon={Trash2} />} title="Or Remove…" text="Takes out the hooks SpaceVibe can edit, with Undo" />
          <Stop last icon={<StopIcon icon={Check} />} title="Or Keep" text="Takes it off the list and changes nothing else" />
        </ol>
        <Quiet>A finding goes away by itself once its cause is gone. One you kept can come back when it changes, such as when more skills are missing.</Quiet>
      </Part>
      <Part title="The four groups">
        <Pieces pieces={[['Control', 'hooks, rules'], ['Balance', 'what an agent lacks']]} />
        <Pieces pieces={[['Watch', 'sessions, limits'], ['Clean up', 'never ran, old logs']]} />
      </Part>
      <Part title="The colours">
        <KindKey />
      </Part>
      <Part title="Not on this page">
        <Elsewhere icon={Plug} title="MCP servers" text="Have no findings here. Their own page marks them." onOpen={() => onOpen('mcp')} />
        <Elsewhere icon={Activity} title="Failed commands" text="Under Failures on the Activity page" onOpen={() => onOpen('activity')} />
      </Part>
    </GuidePanel>
  )
}
