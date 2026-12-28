import { CircleQuestionMark, FileText, Webhook } from 'lucide-react'
import { Elsewhere, GuidePanel, Mono, Part, Pieces, Quiet, Stop, type GuideState } from '../guide/Guide'
import type { PageKey } from '../pages'
import { VerdictTile } from './VerdictIcon'

// The order is Claude Code's own (its permissions page, 2026-12-25): deny, then ask, then allow, over all files together.
export function RulesGuide({ guide, onOpen }: { guide: GuideState; onOpen: (page: PageKey) => void }) {
  return (
    <GuidePanel guide={guide} name="How rules work">
      <Part title="Example">
        <p className="text-muted-foreground">Claude wants to run <Mono className="text-foreground">git push origin main</Mono></p>
        <ol className="flex flex-col gap-1">
          <Stop icon={<VerdictTile verdict="deny" />} title="Deny" text="No rule matches" />
          <Stop state="current" icon={<VerdictTile verdict="ask" />} title="Ask" text={<><Mono>Bash(git push:*)</Mono> matches, so it asks you</>} />
          <Stop state="skipped" icon={<VerdictTile verdict="allow" />} title="Allow" text="Not checked: the first match wins" />
          <Stop state="skipped" last icon={<CircleQuestionMark className="size-3.5 text-muted-foreground" strokeWidth={1.75} />} title="No match at all" text="The permission mode decides" />
        </ol>
        <Quiet>This page lists each file on its own. Claude Code counts them together: a Deny in one beats an Allow in another.</Quiet>
      </Part>
      <Part title="Reading a rule">
        <Pieces pieces={[['Bash', 'the tool'], ['git push', 'starts with'], [':*', 'then anything']]} />
      </Part>
      <Part title="Not on this page">
        <Elsewhere icon={FileText} title="CLAUDE.md" text="Tells Claude what you want. Claude can miss it; a rule is enforced." />
        <Elsewhere icon={Webhook} title="Hooks" text="Run your own check before a tool runs" onOpen={() => onOpen('hooks')} />
      </Part>
    </GuidePanel>
  )
}
