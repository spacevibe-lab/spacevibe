import { ChartColumn, CirclePause, LoaderCircle, MessageCircleQuestion, SquareX, Webhook } from 'lucide-react'
import { Elsewhere, GuidePanel, Part, Pieces, Quiet, Stop, StopIcon, type GuideProps } from '../guide/Guide'

export function ActivityGuide({ guide, onOpen }: GuideProps) {
  return (
    <GuidePanel guide={guide} name="How activity works">
      <Part title="Example">
        <p className="text-muted-foreground">You give Claude Code a task in a terminal</p>
        <ol className="flex flex-col gap-1">
          <Stop icon={<StopIcon icon={LoaderCircle} className="text-ok" />} title="Running" text="It works on the task" />
          <Stop state="current" icon={<StopIcon icon={MessageCircleQuestion} className="text-warn" />} title="Waiting for you" text="It asked a question. Answer it in the terminal." />
          <Stop icon={<StopIcon icon={CirclePause} />} title="Idle" text="The reply is done, and the session is still open" />
          <Stop last icon={<StopIcon icon={SquareX} />} title="Closed" text="The session leaves this list" />
        </ol>
        <Quiet>A long command and a prompt for your approval can look the same in the log. Such a session is Unmeasurable.</Quiet>
        <Quiet>Stop ends the session's process. It always asks first, because it has no Undo.</Quiet>
      </Part>
      <Part title="Reading a session">
        <Pieces pieces={[['Running', 'its state'], ['npm test', 'what it does now'], ['12m', 'open for']]} />
      </Part>
      <Part title="Not on this page">
        <Elsewhere icon={ChartColumn} title="Usage" text="Tokens and estimated cost of the past days" onOpen={() => onOpen('usage')} />
        <Elsewhere icon={Webhook} title="Hooks" text="Every hook, with its errors of the last 7 days" onOpen={() => onOpen('hooks')} />
      </Part>
    </GuidePanel>
  )
}
