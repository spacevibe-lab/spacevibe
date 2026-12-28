import { Activity, ChartColumn, Clock, Gauge, TriangleAlert } from 'lucide-react'
import { Elsewhere, GuidePanel, Part, Pieces, Quiet, Stop, StopIcon, type GuideProps } from '../guide/Guide'

export function LimitsGuide({ guide, onOpen }: GuideProps) {
  return (
    <GuidePanel guide={guide} name="How limits work">
      <Part title="Example">
        <p className="text-muted-foreground">Two hours into a 5-hour window</p>
        <ol className="flex flex-col gap-1">
          <Stop icon={<StopIcon icon={Clock} />} title="60% of the time is left" text="The tick on the bar stands here" />
          <Stop icon={<StopIcon icon={Gauge} solid />} title="45% of the limit is left" text="The bar ends here, before the tick" />
          <Stop state="current" last icon={<StopIcon icon={TriangleAlert} className="text-warn" />} title="Faster than time" text="At this pace it runs out before the reset" />
        </ol>
        <Quiet>The figures are as old as the last reading the agent wrote. After 6 hours a reading is dimmed and no longer judged.</Quiet>
      </Part>
      <Part title="Reading a row">
        <Pieces pieces={[['5-hour', 'the window'], ['45%', 'left of its limit'], ['3h 0m', 'to the reset']]} />
      </Part>
      <Part title="Not on this page">
        <Elsewhere icon={ChartColumn} title="Usage" text="Tokens and estimated cost of the past days" onOpen={() => onOpen('usage')} />
        <Elsewhere icon={Activity} title="Activity" text="The sessions open now, and what each one does" onOpen={() => onOpen('activity')} />
      </Part>
    </GuidePanel>
  )
}
