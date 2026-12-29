import { useState } from 'react'
import { Activity, BookOpen, ClipboardCopy, HardDrive, Scale, Zap, type LucideIcon } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { AgentLogo } from '../activity/SessionList'
import { GROUP_TITLE } from '../equipment/cells'
import { shortPath } from '../equipment/item-rows'
import { Notices, PageTitle, problemsOf } from '../equipment/page-parts'
import type { Loadout } from '../loadout'
import type { PageKey } from '../pages'
import { copyText } from '../settings/copy-text'
import type { FirstAgent, FirstRun } from './first-run'

const list = new Intl.ListFormat('en', { type: 'conjunction' })
const JOBS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Scale, title: 'Control', text: 'Which hooks run, what an agent may do without asking, and which MCP servers it can reach' },
  { icon: Zap, title: 'Balance', text: 'The skills and subagents one agent has and another lacks' },
  { icon: Activity, title: 'Watch', text: 'How much of your limits is left, what you used, and the sessions running now' },
  { icon: HardDrive, title: 'Clean up', text: 'What never ran, and old logs and caches' },
]

// `unsure`: a folder where the program can be was closed to SpaceVibe, so not found is not the same as not here.
function AgentLine({ agent, unsure }: { agent: FirstAgent; unsure: boolean }) {
  const { command } = agent
  return (
    <li className="flex items-center justify-between gap-4 px-4 py-3" aria-label={agent.name}>
      <span className="flex min-w-0 items-center gap-3">
        <AgentLogo id={agent.id} name={agent.name} />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="flex items-baseline gap-2">
            <span className="font-medium">{agent.name}</span>
            <span className="text-xs text-muted-foreground">{agent.installed ? 'Installed. Start it in a project folder' : unsure ? 'Not found, but not every folder could be read. To install it' : 'Not found. Install it with'}</span>
          </span>
          {command && <code className="font-mono text-xs break-words select-text">{command}</code>}
        </span>
      </span>
      {command && (
        <Button
          variant="outline"
          aria-label={`Copy the command for ${agent.name}`}
          onClick={() => {
            if (copyText(command)) toast('Command copied', { description: command })
            else toast.error('SpaceVibe could not write to the clipboard.', { description: command })
          }}
        >
          <ClipboardCopy strokeWidth={1.75} />
          Copy Command
        </Button>
      )}
    </li>
  )
}

// In place of every page that lists what agents have, while there is no agent to read. The window reads again each time it
// gets the focus, so the page goes away by itself once an agent has its settings folder.
export function FirstRunPage({ page, first, loadout, home, onOpen }: { page: PageKey; first: FirstRun; loadout: Loadout; home: string | null; onOpen: (page: PageKey) => void }) {
  const [looking, setLooking] = useState(false)
  const [looked, setLooked] = useState<Date | null>(null)
  const { agents, others } = first
  const installed = agents.filter((a) => a.installed).map((a) => a.name)
  const folders = agents.flatMap((a) => loadout.rows?.roots[a.id] ?? []).map((path) => shortPath(path, home))
  const lookAgain = async () => {
    setLooking(true)
    await loadout.reload()
    setLooked(new Date())
    setLooking(false)
  }
  return (
    <>
      <PageHeader page={page} />
      <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-6 pb-8">
        <div className="mx-auto flex w-full max-w-260 flex-col gap-5">
          <PageTitle
            title={installed.length > 0 ? `${list.format(installed)} ${installed.length === 1 ? 'has' : 'have'} nothing to show yet` : 'SpaceVibe found no agent to show yet'}
            text={`SpaceVibe shows what ${list.format(agents.map((a) => a.name))} can use on this Mac, and what they did. One of them is enough to start.`}
          />
          <Notices loadout={loadout} problems={[...(loadout.offProblem ? [loadout.offProblem] : []), ...loadout.foundProblems, ...problemsOf(loadout)]} home={home} />
          <ul className="divide-y rounded-xl border bg-card" aria-label="Agents to start with">
            {agents.map((agent) => (
              <AgentLine key={agent.id} agent={agent} unsure={loadout.foundProblems.length > 0} />
            ))}
          </ul>
          <div className="flex flex-col gap-3">
            <p className="text-muted-foreground">
              Paste a command into Terminal, then come back to this window: SpaceVibe looks again each time you do. It never runs a command itself.
            </p>
            {others.length > 0 && (
              <p className="text-muted-foreground">
                {list.format(others)} {others.length === 1 ? 'is' : 'are'} on this Mac too, but SpaceVibe does not read {others.length === 1 ? 'it' : 'them'} yet.
              </p>
            )}
            <div className="flex items-center gap-3">
              <Button variant="outline" disabled={looking} onClick={() => void lookAgain()}>
                Look Again
              </Button>
              <Button variant="outline" onClick={() => onOpen('how')}>
                <BookOpen strokeWidth={1.75} />
                How Agents Work
              </Button>
              <span role="status" className="text-xs text-muted-foreground tabular-nums">
                {looked && !looking && !loadout.loadError && `Last looked at ${looked.toLocaleTimeString('en-US')}`}
              </span>
            </div>
          </div>
          <section className="flex flex-col gap-3 pt-3" aria-labelledby="first-jobs">
            <h2 id="first-jobs" className={GROUP_TITLE}>
              What you will see here
            </h2>
            <ul className="flex flex-col gap-3">
              {JOBS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex items-baseline gap-3">
                  <Icon className="size-3.5 shrink-0 translate-y-0.5 text-muted-foreground" strokeWidth={1.75} aria-hidden />
                  <span className="w-20 shrink-0 font-medium">{title}</span>
                  <span className="text-muted-foreground">{text}</span>
                </li>
              ))}
            </ul>
          </section>
          <p className="text-xs text-muted-foreground">
            Looked for the programs in the usual install folders{folders.length > 0 && ` and for the settings in ${list.format(folders)}`}. Settings kept in another folder are not found. Nothing you have here is sent anywhere.
          </p>
        </div>
      </div>
    </>
  )
}
