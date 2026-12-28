import { BUILD_URL, GITHUB_URL, LICENSE_URL, NAV, PLATE, QUESTIONS, RELEASES_URL, SOURCES } from "@/components/content";
import { Rig } from "@/components/rig";
import { Shot } from "@/components/shot";
import { WinchMark } from "@/components/winch-mark";

export default function LandingPage() {
  return (
    <>
      <header className="bar">
        <a className="brand" href="#main" translate="no"><WinchMark />Winch</a>
        <nav aria-label="On this page">
          {NAV.map((link) => <a key={link.href} href={link.href}>{link.label}</a>)}
        </nav>
        <a className="bar-github" href={GITHUB_URL}>GitHub</a>
      </header>

      <main id="main">
        <div className="hero">
          <div className="hero-words">
            <h1>Winch pulls your agents’ setup into view.</h1>
            <div className="hero-lead">
              <p>
                Skills, subagents, hooks, MCP servers and permission rules for Claude Code and Codex, in one Mac app. See
                what runs, what never ran and what is allowed. Change it there, with Undo.
              </p>
              <p className="actions">
                <a className="button" href={GITHUB_URL}>View on GitHub</a>
                <a className="link" href={BUILD_URL}>Build from source</a>
              </p>
              <p className="note">Pre-release: there is no download yet. For macOS 13 or later on Apple silicon.</p>
            </div>
          </div>
          <Rig />
        </div>

        <section className="sources" aria-labelledby="sources-title">
          <div className="sources-words">
            <h2 id="sources-title">Your agents’ setup is spread across your home folder</h2>
            <p>
              Each agent keeps its own files, in its own format, and your projects and plugins add more. Winch reads them
              where they are and shows them in one place.
            </p>
          </div>
          {SOURCES.map((source) => (
            <div className="source" key={source.agent}>
              <h3>
                {/* eslint-disable-next-line @next/next/no-img-element -- a small static mark */}
                <span className="agent-mark"><img src={source.mark} width={18} height={18} alt="" /></span>
                {source.agent}
              </h3>
              <dl>
                {source.places.map(([path, holds]) => (
                  <div key={path}><dt>{path}</dt><dd>{holds}</dd></div>
                ))}
              </dl>
            </div>
          ))}
        </section>

        <section className="control" id="control" aria-labelledby="control-title">
          <div className="heading">
            <h2 id="control-title">See which hook fires and what may run without asking</h2>
          </div>
          <div className="control-shots">
            <div className="shot"><Shot name="hooks" phone="hooks-phone" alt="The Hooks page. Hooks are grouped by event with their runs and problems. The hook block-env-edit.sh is selected: 24 runs in the last 7 days, 3 of them errors." /></div>
            <div className="shot"><Shot name="rules" alt="The capabilities of a settings file. Read files is set to Allow for the whole tool with no prompt, and a choice to change it to Ask is open." /></div>
          </div>
          <div className="three">
            <div>
              <h3>Hooks</h3>
              <p>Grouped by the event that fires them, with runs and errors from Claude Code’s logs. A hook whose script is gone is marked.</p>
            </div>
            <div>
              <h3>Rules</h3>
              <p>Every allow, ask and deny in Claude Code’s settings, file by file. Change “read any file” from Allow to Ask without opening the file.</p>
            </div>
            <div>
              <h3>MCP servers</h3>
              <p>The command or address of each server, which agent has it, and which of its tools Claude Code runs without asking.</p>
            </div>
          </div>
        </section>

        <section className="balance" id="balance" aria-labelledby="balance-title">
          <div className="balance-words">
            <h2 id="balance-title">Give Codex the skill you only gave Claude Code</h2>
            <p>Winch puts both agents side by side, so what one of them lacks is at the top of the list.</p>
            <p>
              Press Add and Winch writes the skill where the other agent looks for it. It works for skills, subagents and
              MCP servers, in both directions.
            </p>
          </div>
          <div className="shot"><Shot name="skills" phone="skills-phone" alt="The Skills page. Five skills are missing in Codex. The skill diagnosing-bugs is selected, with an Add button beside Codex." /></div>
        </section>

        <section className="watch" id="watch" aria-labelledby="watch-title">
          <div className="heading">
            <h2 id="watch-title">Know what is left before you hit the limit</h2>
          </div>
          <figure className="watch-limits">
            <div className="shot"><Shot name="limits" phone="limits-phone" alt="The Limits page. Each usage window of Claude Code and Codex has a bar for what is left and a mark for the time that is left. Weekly Opus has 12 percent left." /></div>
            <figcaption>
              <h3>Limits</h3>
              <p>What is left of each 5-hour and weekly window, next to how much time is left in it.</p>
            </figcaption>
          </figure>
          <figure className="watch-usage">
            <div className="shot"><Shot name="usage" phone="usage-phone" alt="The Usage page. A bar chart of the estimated cost per day over 30 days, 391 dollars in total, above a list of projects." /></div>
            <figcaption>
              <h3>Usage</h3>
              <p>Tokens and estimated cost by day, project and model, from the logs on your Mac.</p>
            </figcaption>
          </figure>
          <div className="watch-activity">
            <h3>Activity</h3>
            <p>Every session that is running now, the ones waiting for you, and the commands that failed.</p>
          </div>
        </section>

        <section className="clean" id="clean-up" aria-labelledby="clean-title">
          <div className="shot"><Shot name="never" phone="never-phone" alt="The Skills page showing only the three skills that never ran." /></div>
          <div className="clean-words">
            <h2 id="clean-title">Take out what never ran</h2>
            <p>
              Extras are easy to install and easy to forget. Winch checks your session logs and lists the skills,
              subagents, hooks and MCP servers that appear in none of them.
            </p>
            <p>Remove what you no longer want. Winch keeps a copy, and Undo puts it back.</p>
            <h3>Storage</h3>
            <p>Move old session logs and caches to the macOS Trash. Your usage counts stay.</p>
          </div>
        </section>

        <section className="facts" aria-labelledby="facts-title">
          <div className="plate">
            <i /><i /><i /><i />
            <h2 id="facts-title"><WinchMark />Winch</h2>
            <dl>
              {PLATE.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
            </dl>
          </div>
          <div className="questions">
            <h2>Questions</h2>
            {QUESTIONS.map(({ q, a }) => (
              <details key={q}><summary>{q}</summary><p>{a}</p></details>
            ))}
          </div>
        </section>
      </main>

      <footer className="ending">
        <h2>Winch is free and open source</h2>
        <p className="actions">
          <a className="button" href={GITHUB_URL}>View on GitHub</a>
          <a className="link" href={RELEASES_URL}>See releases</a>
        </p>
        <div className="fine">
          <p>
            The pictures show the app with made-up data. Winch is not affiliated with Anthropic or OpenAI. Claude Code and
            Codex are trademarks of their owners.
          </p>
          <p><a href={LICENSE_URL}>GPL-3.0 licence</a></p>
        </div>
      </footer>
    </>
  );
}
