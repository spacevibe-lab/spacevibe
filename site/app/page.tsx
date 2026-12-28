import { ArrowRight, Check, CircleSlash, Code, FolderOpen, Laptop, Plus, Undo2, UserX } from "lucide-react";

import {
  AGENTS, BUILD_URL, COMPARE, GITHUB_URL, ISSUES_URL, LICENSE_URL, NAV, PAGES, QUESTIONS, RELEASES_URL, ROWS, SIZES, SOURCES,
} from "@/components/content";
import { PageIcon } from "@/components/icon";
import { Shot } from "@/components/shot";
import { SpacevibeLogo, SpacevibeMark } from "@/components/spacevibe-logo";
import { Theme } from "@/components/theme";
import { Tour } from "@/components/tour";

const icon = { size: 17, strokeWidth: 1.75, "aria-hidden": true } as const;

function WorksWith() {
  return (
    <ul className="chips">
      {AGENTS.map((agent) => (
        <li key={agent.name}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a small static mark */}
          <span className="agent-mark"><img src={agent.mark} width={14} height={14} alt="" /></span>
          {agent.name}
        </li>
      ))}
    </ul>
  );
}

export default function LandingPage() {
  return (
    <>
      <header className="bar">
        <div className="wrap">
          <a className="brand" href="#main" translate="no"><SpacevibeLogo /><SpacevibeMark /></a>
          <nav aria-label="On this page">
            {NAV.map((link) => <a key={link.href} href={link.href}>{link.label}</a>)}
          </nav>
          <div className="bar-end">
            <Theme />
            <a className="bar-link" href={BUILD_URL}>Build</a>
            <a className="button small" href={GITHUB_URL}>GitHub</a>
          </div>
        </div>
      </header>

      <main id="main">
        <div className="hero wrap">
          <a className="pill" href={BUILD_URL}><b>Pre-release</b>Build it from source today<ArrowRight size={14} aria-hidden="true" /></a>
          <h1>Your agents’ setup, in one app</h1>
          <p className="lead">
            SpaceVibe shows the skills, subagents, hooks, MCP servers and permission rules of Claude Code and Codex. See what
            runs, what never ran and what is allowed, and change it with Undo.
          </p>
          <p className="actions">
            <a className="button" href={GITHUB_URL}>View on GitHub</a>
            <a className="button quiet" href={BUILD_URL}>Build from source</a>
          </p>
          <p className="note">Free and open source · macOS 13 or later · there is no download yet</p>
          <div className="works"><span>Works with</span><WorksWith /></div>
          <Tour />
        </div>

        <section className="wrap" aria-labelledby="add-title">
          <h2 id="add-title">Give Codex the skill you only gave Claude Code</h2>
          <p className="lead">SpaceVibe puts both agents side by side, so what one of them lacks is at the top of the list.</p>
          <div className="card feature">
            {/* eslint-disable-next-line @next/next/no-img-element -- the export serves the file as it is */}
            <img className="panel" src="/app/add.webp" width={SIZES.add[0]} height={SIZES.add[1]} loading="lazy" alt="The panel of the skill diagnosing-bugs: 23 sessions in Claude Code, missing in Codex, with an Add button." />
            <div>
              <h3>Added in one click</h3>
              <ol>
                <li>Open Skills. What Codex lacks is listed first.</li>
                <li>Pick a skill to see where it is and how often it ran.</li>
                <li>Press Add. SpaceVibe writes it where Codex looks for it.</li>
              </ol>
              <h4>Works with</h4>
              <WorksWith />
            </div>
          </div>
          <div className="cards three">
            <div className="card">
              <span className="tile"><PageIcon page="skills" /></span>
              <h3>Skills</h3>
              <p>The whole folder goes over, with the scripts and files the skill brings along.</p>
            </div>
            <div className="card">
              <span className="tile"><PageIcon page="subagents" /></span>
              <h3>Subagents</h3>
              <p>Rewritten in the format the other agent reads, from Claude Code to Codex or back.</p>
            </div>
            <div className="card">
              <span className="tile"><PageIcon page="mcp" /></span>
              <h3>MCP servers</h3>
              <p>Address, command and hidden values are carried over. The values are never shown.</p>
            </div>
          </div>
        </section>

        <section className="wrap" id="inside" aria-labelledby="inside-title">
          <div className="center">
            <h2 id="inside-title">See what each page tells you</h2>
            <p className="lead">These are pictures of the real app, on made-up data.</p>
          </div>
          {ROWS.map((row) => (
            <article className="row" key={row.key}>
              <div className="row-words">
                <p className="row-name"><span className="tile"><PageIcon page={row.key} /></span><b>{PAGES.find((page) => page.key === row.key)?.name}</b><span>· {row.job}</span></p>
                <h3>{row.title}</h3>
                <p>{row.text}</p>
              </div>
              <div className="frame"><Shot kind="row" page={row.key} alt={row.alt} /></div>
            </article>
          ))}
        </section>

        <section className="wrap" aria-labelledby="safe-title">
          <h2 id="safe-title">Safe to look, safe to change</h2>
          <p className="lead">Looking changes nothing. When you do change something, you can take it back.</p>
          <div className="cards two">
            <div className="card">
              <div className="demo" aria-hidden="true">
                <div className="line"><span><Check {...icon} />Skill added to Codex</span><b className="key">Undo</b></div>
                <div className="line dim"><span><Undo2 {...icon} />Rule set back to Allow</span></div>
              </div>
              <h3>Undo for every change to your setup</h3>
              <p>Undo takes back that one change. If a settings file has a newer edit it would overwrite, it stops and tells you. A skill or subagent you added is taken out as it is now, with any edits made since.</p>
            </div>
            <div className="card">
              <div className="demo" aria-hidden="true">
                <div className="line"><code>curl -H &quot;Authorization: Bearer •••&quot;</code></div>
                <div className="line dim"><code>LINEAR_API_KEY</code><span>Hidden</span></div>
              </div>
              <h3>Secrets stay hidden</h3>
              <p>The env and header values of MCP servers are never shown, and credentials SpaceVibe recognises in a command are masked.</p>
            </div>
            <div className="card">
              <div className="demo" aria-hidden="true">
                <div className="line"><code>block-env-edit.sh</code><span>Shown</span></div>
                <div className="line dim"><code>npx -y @upstash/context7-mcp</code><span>Shown</span></div>
              </div>
              <h3>Shown, not run</h3>
              <p>SpaceVibe never starts a hook, a skill or an MCP server. The one command it can pass on is your own status line, if you install the limits reading.</p>
            </div>
            <div className="card">
              <div className="demo" aria-hidden="true">
                <div className="line"><span>Claude Code</span><b>96 runs</b></div>
                <div className="line dim"><span>Codex</span><span>Unmeasurable</span></div>
              </div>
              <h3>It says when it cannot know</h3>
              <p>Codex does not record hook runs, so SpaceVibe says they cannot be measured. It does not call them zero.</p>
            </div>
          </div>
        </section>

        <section className="wrap" id="pages" aria-labelledby="pages-title">
          <h2 id="pages-title">Every page, in one window</h2>
          <p className="lead">What each one is for.</p>
          <ul className="cards three catalog">
            {PAGES.map((page) => (
              <li className={page.key === "how" ? "card whole" : "card"} key={page.key}>
                <span className="tile"><PageIcon page={page.key} /></span>
                <div><h3>{page.name}</h3><p>{page.about}</p></div>
              </li>
            ))}
          </ul>
        </section>

        <section className="wrap" aria-labelledby="compare-title">
          <h2 id="compare-title">Already on your Mac, and what SpaceVibe adds</h2>
          <p className="lead">Your agents write all of this down. SpaceVibe reads the files where they are and makes them readable.</p>
          <div className="card table">
            <table>
              <thead><tr><th scope="col">The files</th><th scope="col">What they hold</th><th scope="col">What SpaceVibe adds</th></tr></thead>
              <tbody>
                {COMPARE.map(([name, files, hold, adds]) => (
                  <tr key={name}><th scope="row">{name}</th><td>{hold}<code>{files}</code></td><td>{adds}</td></tr>
                ))}
              </tbody>
            </table>
            <div className="table-end">
              <p>Editing the files by hand still works. SpaceVibe reads what is there.</p>
              <a className="button" href={GITHUB_URL}>View on GitHub</a>
            </div>
          </div>
        </section>

        <section className="wrap" id="privacy" aria-labelledby="privacy-title">
          <h2 id="privacy-title">Private by default, with nothing to turn off</h2>
          <p className="lead">Your session logs hold your code and your prompts. SpaceVibe reads them on your Mac and nowhere else.</p>
          <div className="cards three">
            <div className="card"><span className="tile"><Laptop {...icon} /></span><h3>Stays on this Mac</h3><p>The app makes no network requests. Everything it shows comes from files on your disk.</p></div>
            <div className="card"><span className="tile"><UserX {...icon} /></span><h3>No account</h3><p>Nothing to sign up for, no telemetry and no analytics.</p></div>
            <div className="card"><span className="tile"><Code {...icon} /></span><h3>Source you can read</h3><p>All of it is on GitHub under GPL-3.0, so you can check each of these claims.</p></div>
          </div>
          <div className="card places">
            <div className="places-head">
              <h3>Where SpaceVibe reads</h3>
              <p>These are the main places in your home folder. Plugins, projects and caches add more, and SpaceVibe reads those too.</p>
              <ul>
                <li><FolderOpen {...icon} /><span><b>Writes</b> skills, subagents, hooks, MCP servers and Claude Code’s rules, only when you ask. Storage moves old logs and caches to the Trash, and the limits reading you can install sets Claude Code’s status line entry.</span></li>
                <li><CircleSlash {...icon} /><span><b>Never writes</b> CLAUDE.md, AGENTS.md or model settings.</span></li>
              </ul>
            </div>
            {SOURCES.map((source) => (
              <div className="source" key={source.agent}>
                <h4>{source.agent}</h4>
                <dl>{source.places.map(([path, holds]) => <div key={path}><dt>{path}</dt><dd>{holds}</dd></div>)}</dl>
              </div>
            ))}
          </div>
        </section>

        <section className="wrap" id="open-source" aria-labelledby="open-title">
          <h2 id="open-title">Free and open source</h2>
          <p className="lead">One version with every page in it. There is no paid plan.</p>
          <div className="card offer">
            <div>
              <div className="offer-name"><span aria-hidden="true"><SpacevibeMark /></span><div><h3>SpaceVibe</h3><p>The whole app, for every Mac you use.</p></div></div>
              <p className="price">Free</p>
              <a className="button wide" href={GITHUB_URL}>View on GitHub</a>
              <p className="note">Pre-release: build it from source for now. <a href={RELEASES_URL}>Releases</a> is where the first download will be.</p>
            </div>
            <div>
              <ul>
                {["Every page, nothing locked", "Undo for changes to your setup", "Works offline", "No account and no telemetry", "Source on GitHub"].map((line) => (
                  <li key={line}><Check {...icon} />{line}</li>
                ))}
              </ul>
              <dl>
                <div><dt>Requires</dt><dd>macOS 13 or later</dd></div>
                <div><dt>Licence</dt><dd><a href={LICENSE_URL}>GPL-3.0</a></dd></div>
              </dl>
            </div>
          </div>
        </section>

        <section className="wrap questions" id="questions" aria-labelledby="questions-title">
          <div>
            <h2 id="questions-title">Questions</h2>
            <p className="lead">Something else? <a href={ISSUES_URL}>Ask on GitHub</a>.</p>
          </div>
          <div className="card">
            {QUESTIONS.map(({ group, items }) => (
              <div className="question-group" key={group}>
                <h3>{group}</h3>
                {items.map(([q, a]) => (
                  <details key={q}><summary>{q}<span><Plus size={15} strokeWidth={1.75} aria-hidden="true" /></span></summary><p>{a}</p></details>
                ))}
              </div>
            ))}
          </div>
        </section>

        <section className="wrap center closing" aria-labelledby="closing-title">
          <h2 id="closing-title">SpaceVibe for Mac</h2>
          <p className="lead">Free · macOS 13 or later</p>
          <p className="actions"><a className="button" href={GITHUB_URL}>View on GitHub</a></p>
        </section>
      </main>

      <footer>
        <div className="wrap">
          <div className="foot-top">
            <div className="foot-brand"><SpacevibeLogo /><p>SpaceVibe: your coding agents’ setup in one Mac app.</p></div>
            <nav aria-label="Page sections">{NAV.map((link) => <a key={link.href} href={link.href}>{link.label}</a>)}</nav>
          </div>
          <nav aria-label="Project">
            <a href={GITHUB_URL}>GitHub</a>
            <a href={BUILD_URL}>Build from source</a>
            <a href={RELEASES_URL}>Releases</a>
            <a href={ISSUES_URL}>Issues</a>
            <a href={LICENSE_URL}>Licence</a>
          </nav>
          <p className="fine">
            The pictures show the app with made-up data. SpaceVibe is not affiliated with Anthropic, OpenAI or Apple. Claude Code,
            Codex, Mac and macOS are trademarks of their owners.
          </p>
        </div>
      </footer>
    </>
  );
}
