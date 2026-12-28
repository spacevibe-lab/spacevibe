import { Activity, Coins, FileText, Gauge, Sigma } from 'lucide-react'
import { Elsewhere, GuidePanel, Mono, Part, Pieces, Quiet, Stop, StopIcon, type GuideProps } from '../guide/Guide'

export function UsageGuide({ guide, onOpen }: GuideProps) {
  return (
    <GuidePanel guide={guide} name="How usage is counted">
      <Part title="Example">
        <p className="text-muted-foreground">Claude answers you in the project <Mono className="text-foreground">web-shop</Mono></p>
        <ol className="flex flex-col gap-1">
          <Stop icon={<StopIcon icon={FileText} />} title="The session log" text="Claude Code writes down the tokens of each reply" />
          <Stop icon={<StopIcon icon={Sigma} />} title="The sum" text="SpaceVibe adds them up by project, model and day" />
          <Stop last icon={<StopIcon icon={Coins} solid />} title="The estimated cost" text="Those tokens at the price of the model's API" />
        </ol>
        <Quiet>With a subscription you do not pay this amount: it shows how much you use. A model with no known price says n/a, never $0.</Quiet>
        <Quiet>SpaceVibe keeps the counts, so a day stays here after the agent deletes its old logs.</Quiet>
      </Part>
      <Part title="Reading a row">
        <Pieces pieces={[['web-shop', 'the project'], ['$4.20', 'estimated cost'], ['3.1M', 'tokens']]} />
      </Part>
      <Part title="Not on this page">
        <Elsewhere icon={Gauge} title="Limits" text="How much of your usage windows is left" onOpen={() => onOpen('limits')} />
        <Elsewhere icon={Activity} title="Activity" text="What each session open now has cost so far" onOpen={() => onOpen('activity')} />
      </Part>
    </GuidePanel>
  )
}
