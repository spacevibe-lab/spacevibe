# Product

<!-- impeccable:product-schema 1 -->

Product truth for SpaceVibe: who uses it, what it is for, and what future work must keep. Lines marked `(owner, date)` were confirmed by the owner; the rest restate tracked docs and link to them. The visual system lives in [DESIGN.md](DESIGN.md), engineering policy in [AGENTS.md](AGENTS.md). This one file covers both `apps/web` and `apps/desktop`, because the desktop app is a shell around the web interface.

## Platform

web

## Users

Developers who already work with coding agents such as Claude Code or Codex and run several of them at once. They keep SpaceVibe open all day and come back to it between other work to see which agent needs them. (owner, 2026-12-12)

They know Git, diffs, worktrees and pull requests. Copy uses those words without explaining them, and screens may be information-dense. People who are new to coding are not the primary audience. (owner, 2026-12-12)

## Product Purpose

SpaceVibe is a local-first desktop workspace for coding agents. It keeps projects, tasks, provider sessions and the tools around them (changes, terminal, browser, files, editor, Git) in one application, so a developer can hand work to several agents and stay in control of it: see its state, answer its requests, and review the result before it leaves the workspace.

Success for the user follows from the positioning below: while several agents run, they can tell which one is waiting on them, which finished and which failed, without opening each chat.

No numeric success measure has been decided.

## Positioning

Supervising many agents without losing your focus. Agents scale; the developer's attention does not, so SpaceVibe treats that attention as the scarce resource. The reason to choose SpaceVibe is that parallel agent work stays trackable at a glance (which agent needs you, which is done, which failed) while only work that is blocked on the developer may interrupt them. (owner, 2026-12-18; refines the 2026-12-12 positioning "Supervising many agents at once")

What carries that claim today ([core concepts](docs/core-concepts.md)):

- Each task owns one body of work: its conversation, provider session, environment, tool activity and Git changes.
- Activity leads with Priority: every chat waiting on an answer, then unseen finished or failed work, then running chats.
- Inbox, Kanban and Tasks show the same status per chat (running, needs you, review, failed) and let a pending request be approved without opening the chat.
- Managed worktrees keep parallel tasks out of each other's checkout.

Not built yet: the interruption half of the claim. Finished work and work waiting on the developer reach the same toast and system notification, and nothing holds alerts back for a while or for one project ([taskCompletion.tsx](apps/web/src/notifications/taskCompletion.tsx)).

Running nine agent runtimes on the subscriptions a developer already has supports that claim; it is not the lead. (inferred: the owner picked supervision over it as the main reason, 2026-12-12)

## Operating Context

- Runs on the developer's own machine. Release targets are Windows x64, macOS Intel, macOS Apple Silicon and Linux x64 ([README](README.md)). A server and web mode can be opened from another device ([remote access](REMOTE.md)).
- Stays open through the working day while agents run. The user visits in short glances between other work, then in longer sessions to review a result.
- Uses the provider runtimes and accounts already installed and signed in on the machine. SpaceVibe adds no model plan of its own ([quickstart](docs/quickstart.md)).
- Work happens in Git repositories, in the local checkout or an isolated managed worktree, and is reviewed as diffs and pull requests.
- The basic loop: add a project, create a task, pick a provider and model, state a verifiable objective, supervise, review the diff ([quickstart](docs/quickstart.md)).

## Capabilities and Constraints

- **Ownership model.** Workspace, project, task, goal, turn, provider session, environment ([core concepts](docs/core-concepts.md)).
- **Surfaces.** Sidebar with Activity, Code review, Tasks, Kanban, Inbox, the conversation and composer, split views, and workspace tools for changes, terminal, browser, files and editor, and Git. Automations and external MCP access sit beside them ([README](README.md), [external MCP](docs/external-mcp.md)).
- **Providers.** Codex, Claude, Cursor, Antigravity, Grok, Droid, OpenCode, Pi and Devin. They differ in models, effort options, approvals and session features; no screen may assume they are alike ([providers](docs/providers.md)).
- **Two apps from one `main`.** SpaceVibe (Stable) and SpaceVibe Beta have separate identities, data homes and update feeds. Everything merged ships in both unless it is gated as Beta-only ([Beta guide](BETA.md)).
- **Language.** The interface is English-only; dates, times and numbers follow the system locale ([interface text](docs/internationalization.md)).
- **Maturity.** Early-stage software. APIs and interface details still change ([README](README.md)).
- **Change control.** Any visible or interaction change needs the owner's explicit authorization ([AGENTS.md](AGENTS.md)).
- **Honest state.** A task is never shown as finished, stopped or recovered unless it is; unproven process cleanup or provider startup is not reported as success ([AGENTS.md](AGENTS.md)).

Not decided:

- One word for the unit of work. Docs and interface use task, thread and chat for the same thing, and Tasks is also the name of the to-do list.
- A numeric success measure.
- The tagline. "Agents run in parallel. You stay on one thing." is proposed to replace the README line; not confirmed.

## Brand Commitments

- **Name.** SpaceVibe, and SpaceVibe Beta for the second app. Tracked files use only this name; `bun run brand:check` enforces it ([AGENTS.md](AGENTS.md)).
- **Line.** "A focused workspace for coding agents." ([README](README.md))
- **Assets.** Logo and app icons in `assets/prod/`, with Beta and development variants in `assets/beta/` and `assets/dev/`.
- **Voice.** Sentences (descriptions, hints, messages) are written in SpaceVibe's own voice; page, group and setting names stay the common word a user searches for. Sentence case, no em dash, no exclamation marks. The rules live under Copy in [DESIGN.md](DESIGN.md); there is no separate voice guide.
- **Look.** Owned by [DESIGN.md](DESIGN.md) and not repeated here.

## Evidence on Hand

- Capability list and install targets: [README](README.md).
- Behavior of every main surface: [core concepts](docs/core-concepts.md), [providers](docs/providers.md), [quickstart](docs/quickstart.md).
- Owner decisions on recent redesigns: the specs in `docs/specs/`.
- App performance measurements: `benchmarks/` (they measure the app, not user outcomes).
- Website and hosted documentation are linked from the README; their content was not checked for this file.

Not on hand, and not to be invented: testimonials, user or download counts, case studies, press, pricing (SpaceVibe sells no plan), and any measured effect on a developer's output.

## Product Principles

1. **Attention first.** What the user must act on (an agent waiting on them, a failure, finished work) is found before anything else. (owner, 2026-12-12)
2. **Written for developers.** Use the words developers already use and do not teach Git. (owner, 2026-12-12)
3. **Outcome before story.** Show whether a turn worked and what changed before the account of how ([chat spec](docs/specs/2026-12-12-chat-outcome-first.md)).
4. **State is never overstated.** Running, stopped, failed and done mean exactly that; trust in a glance depends on it ([AGENTS.md](AGENTS.md)).
5. **Your agents, your machine.** SpaceVibe works with the runtimes and accounts the developer already has, and shows each provider's real limits instead of hiding them ([providers](docs/providers.md)).
6. **Interrupt on purpose.** Only work that is blocked on the user (an approval, a question) may interrupt them; finished and failed work waits for their next natural break. Holding an alert never hides state: the glance still shows it. A new feature must lower what the user has to keep in mind. (inferred from the 2026-12-18 positioning)

## Accessibility & Inclusion

- WCAG 2.2 AA is the target for every new or changed screen. (owner, 2026-12-12)
- Already in the design rules: keyboard focus stays visible, open and close motion respects reduced motion, and text size and density follow the user's Settings ([DESIGN.md](DESIGN.md)).
- No audit against WCAG 2.2 AA has been run, so current conformance is unknown.
