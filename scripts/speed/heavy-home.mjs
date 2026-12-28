// Writes a LARGE synthetic home for the speed check: the fixture home, plus the lists and logs of a heavy user, so that
// slow code costs enough time to measure. Names and text are made up here; nothing is read from a real machine (S-R2).
// The same `now` always writes the same bytes, so two versions of SpaceVibe are measured on the same work.
import { chmodSync, closeSync, mkdirSync, openSync, readFileSync, utimesSync, writeFileSync, writeSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, join } from 'node:path'
import { writeFixtureHome } from '../fixture-home.mjs'

const DAY = 86_400_000
const HOUR = 3_600_000
const COUNT = { skills: 150, agents: 60, hooks: 60, rules: 80, projects: 20, servers: 40, sessions: 500, subagents: 350, rollouts: 200 }
const LIVE_PID = 41004 // made up; only the fake process list answers for it
const LIVE_BYTES = 15e6
const PROSE = 'the quick brown function returns a value from module index and then export const type string number error at line path src components render state '.repeat(60)

export function writeHeavyHome(dir, now = Date.now()) {
  writeFixtureHome(dir, { now })
  const claude = join(dir, '.claude')
  const codex = join(dir, '.codex')
  const random = seeded(12345)
  const pick = (n) => Math.floor(random() * n)
  const put = (path, text, mode) => {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, text)
    if (mode) chmodSync(path, mode)
  }

  for (const name of ['claude', 'codex']) put(join(dir, '.local', 'bin', name), '', 0o755)

  // Lists
  const skillText = (name) => `---\nname: ${name}\ndescription: Synthetic ${name} with a description of a usual length\n---\n\n${'Body line of the skill.\n'.repeat(60)}`
  for (let i = 0; i < COUNT.skills; i++) {
    put(join(claude, 'skills', `big-skill-${i}`, 'SKILL.md'), skillText(`big-skill-${i}`))
    if (i % 3 === 0) put(join(codex, 'skills', `big-skill-${i}`, 'SKILL.md'), skillText(`big-skill-${i}`))
  }
  for (let i = 0; i < COUNT.agents; i++) {
    put(join(claude, 'agents', `big-agent-${i}.md`), `---\nname: big-agent-${i}\ndescription: Synthetic agent ${i}\n---\n\nBody\n`)
  }
  const settingsPath = join(claude, 'settings.json')
  const settings = JSON.parse(readFileSync(settingsPath, 'utf8'))
  const hooks = Array.from({ length: COUNT.hooks }, (_, i) => ({ event: ['PreToolUse', 'PostToolUse', 'Stop', 'SessionStart'][i % 4], command: `echo hook-${i}` }))
  for (const { event, command } of hooks) (settings.hooks[event] ??= []).push({ matcher: 'Bash', hooks: [{ type: 'command', command }] })
  for (let i = 0; i < COUNT.rules; i++) settings.permissions.allow.push(`Bash(tool${i}:*)`)
  writeFileSync(settingsPath, JSON.stringify(settings, null, 2))
  const servers = Array.from({ length: COUNT.servers }, (_, i) => [`big-server-${i}`, { command: 'npx', args: ['-y', `synthetic-server-${i}`] }])
  put(join(claude, '.claude.json'), JSON.stringify({ mcpServers: Object.fromEntries(servers) }))
  const projects = Array.from({ length: COUNT.projects }, (_, i) => join(dir, 'work', `big-project-${i}`))
  projects.forEach((project, i) => {
    put(join(project, '.claude', 'settings.json'), JSON.stringify({ permissions: { allow: Array.from({ length: 10 }, (_, j) => `Bash(p${i}t${j}:*)`) } }))
  })

  // Logs. `step(k)` gives the records of turn k; turns are written until the log has its size.
  const writeLog = (path, at, size, step) => {
    mkdirSync(dirname(path), { recursive: true })
    const file = openSync(path, 'w')
    for (let written = 0, k = 0; written < size; ) {
      let chunk = ''
      while (chunk.length < 1e6 && written + chunk.length < size) for (const record of step(k++)) chunk += `${JSON.stringify(record)}\n`
      writeSync(file, chunk)
      written += chunk.length
    }
    closeSync(file)
    utimesSync(path, new Date(at), new Date(at))
  }
  const stamp = (at, back, k, every) => new Date(Math.min(at, at - back + k * every)).toISOString()

  const claudeTurns = (session, cwd, at) => (k) => {
    const id = `${session}-${k}`
    const base = { timestamp: stamp(at, 3e6, k, 4000), cwd, sessionId: session, uuid: uuid(id), parentUuid: uuid(`${id}p`), version: '2.1.0', gitBranch: 'main' }
    const [name, input] = claudeTool(random(), cwd)
    const failed = name === 'Bash' && random() < 0.08
    const records = [
      {
        type: 'assistant',
        ...base,
        message: {
          id: `msg-${id}`,
          model: 'claude-sonnet-5-5',
          role: 'assistant',
          content: [{ type: 'text', text: PROSE.slice(0, 100 + pick(800)) }, { type: 'tool_use', id: `tu-${id}`, name, input }],
          usage: { input_tokens: 10, output_tokens: 400, cache_creation_input_tokens: 2000, cache_read_input_tokens: 80000 },
        },
      },
      {
        type: 'user',
        ...base,
        message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: `tu-${id}`, is_error: failed, content: (failed ? 'Exit code 1\n' : '') + PROSE.slice(0, 200 + pick(6000)) }] },
      },
    ]
    if (random() < 0.5) {
      const hook = hooks[pick(hooks.length)]
      records.push({ type: 'attachment', ...base, attachment: { type: 'hook_success', hookEvent: hook.event, command: hook.command, durationMs: 20, exitCode: 0 } })
    }
    return records
  }
  const claudeTool = (roll, cwd) => {
    if (roll < 0.06) return ['Skill', { skill: `big-skill-${pick(COUNT.skills)}` }]
    if (roll < 0.09) return ['Task', { subagent_type: `big-agent-${pick(COUNT.agents)}`, description: 'x' }]
    if (roll < 0.4) return ['Bash', { command: `pnpm test ${pick(40)}` }]
    const file_path = `${cwd}/src/f${pick(200)}.ts`
    if (roll < 0.6) return ['Edit', { file_path, old_string: PROSE.slice(0, 300), new_string: PROSE.slice(0, 500) }]
    return ['Read', { file_path }]
  }
  const codexTurns = (session, cwd, at) => (k) => {
    const event = (type, payload) => ({ timestamp: stamp(at, 1e6, k, 1000), type, payload })
    const command = random() < 0.05 ? `cat ${codex}/skills/big-skill-${pick(COUNT.skills / 3) * 3}/SKILL.md` : 'ls -la src'
    const total = { input_tokens: 9000 * (k + 1), cached_input_tokens: 7000 * (k + 1), output_tokens: 300 * (k + 1) }
    const seconds = Math.floor(now / 1000)
    const rate_limits = {
      primary: { used_percent: 20, window_minutes: 300, resets_at: seconds + 9000 },
      secondary: { used_percent: 40, window_minutes: 10080, resets_at: seconds + 400000 },
      plan_type: 'pro',
    }
    const head = [event('session_meta', { id: session, cwd, source: 'cli' }), event('turn_context', { model: 'gpt-6-astra' }), event('event_msg', { type: 'user_message', message: 'Do a thing' })]
    return [
      ...(k === 0 ? head : []),
      event('response_item', { type: 'function_call', name: 'shell', call_id: `c${k}`, arguments: JSON.stringify({ command: ['bash', '-lc', command] }) }),
      event('response_item', { type: 'function_call_output', call_id: `c${k}`, output: PROSE.slice(0, 200 + pick(5000)) }),
      event('event_msg', { type: 'token_count', info: { total_token_usage: total }, rate_limits }),
    ]
  }

  // Most logs are small and a few are large, as in a real folder.
  const size = () => Math.min(15e6, Math.exp(Math.log(120e3) + 1.3 * Math.sqrt(-2 * Math.log(random() || 1e-9)) * Math.cos(2 * Math.PI * random())))
  const when = () => now - HOUR - random() * 30 * DAY
  const folder = (cwd) => join(claude, 'projects', cwd.replaceAll('/', '-'))
  const sessions = Array.from({ length: COUNT.sessions }, (_, i) => ({ id: uuid(`session-${i}`), cwd: projects[Math.floor(random() ** 2 * projects.length)], at: when() }))
  for (const { id, cwd, at } of sessions) writeLog(join(folder(cwd), `${id}.jsonl`), at, size(), claudeTurns(id, cwd, at))
  for (let i = 0; i < COUNT.subagents; i++) {
    const { id, cwd, at } = sessions[pick(sessions.length)]
    writeLog(join(folder(cwd), id, 'subagents', `agent-${i}.jsonl`), at, size() / 2, claudeTurns(`${id}-s${i}`, cwd, at))
  }
  for (let i = 0; i < COUNT.rollouts; i++) {
    const id = uuid(`rollout-${i}`)
    const at = when()
    const iso = new Date(at).toISOString()
    const path = join(codex, 'sessions', ...iso.slice(0, 10).split('-'), `rollout-${iso.slice(0, 19).replaceAll(':', '-')}-${id}.jsonl`)
    writeLog(path, at, size(), codexTurns(id, projects[i % projects.length], at))
  }

  // One long session that is running now
  const live = { id: uuid('live'), cwd: projects[0], at: now - 2000 }
  writeLog(join(folder(live.cwd), `${live.id}.jsonl`), live.at, LIVE_BYTES, claudeTurns(live.id, live.cwd, live.at))
  put(join(claude, 'sessions', `${LIVE_PID}.json`), JSON.stringify({ pid: LIVE_PID, sessionId: live.id, cwd: live.cwd, startedAt: now - HOUR, status: 'busy', statusUpdatedAt: now }))
  const processes = join(dir, '.spacevibe', 'activity-proc.json')
  const list = JSON.parse(readFileSync(processes, 'utf8'))
  list.alive.push(LIVE_PID)
  writeFileSync(processes, JSON.stringify(list))
}

function seeded(seed) {
  let state = seed
  return () => (state = (state * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
}

function uuid(key) {
  const h = createHash('md5').update(key).digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20)}`
}
