import { Globe, Plug, Scale, Zap } from 'lucide-react'
import { Elsewhere, GuidePanel, Mono, Part, Pieces, Quiet, Stop, StopIcon, type GuideProps } from '../guide/Guide'

export function McpGuide({ guide, onOpen }: GuideProps) {
  return (
    <GuidePanel guide={guide} name="How MCP servers work">
      <Part title="Example">
        <p className="text-muted-foreground">You ask Claude what is new in your issue tracker</p>
        <ol className="flex flex-col gap-1">
          <Stop icon={<StopIcon icon={Plug} solid />} title={<Mono>tracker</Mono>} text="This server gives Claude a tool that lists issues" />
          <Stop icon={<StopIcon icon={Scale} />} title="Rules" text="An Allow rule for the tool lets it run with no prompt" />
          <Stop last icon={<StopIcon icon={Globe} />} title="The server does the work" text="Remote is a web service, Local a program on this Mac" />
        </ol>
        <Quiet>Runs without asking is checked in Claude Code only. SpaceVibe never starts a server, and never shows the values of its env and headers.</Quiet>
      </Part>
      <Part title="Reading a row">
        <Pieces pieces={[['tracker', 'the server'], ['Remote', 'where it runs'], ['3d', 'since the last use']]} />
      </Part>
      <Part title="Not on this page">
        <Elsewhere icon={Scale} title="Rules" text="Where you allow, ask about or deny a server's tools" onOpen={() => onOpen('rules')} />
        <Elsewhere icon={Zap} title="Skills" text="Tell an agent how to do a task, and add no tools" onOpen={() => onOpen('skills')} />
      </Part>
    </GuidePanel>
  )
}
