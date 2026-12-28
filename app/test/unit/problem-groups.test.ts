import { describe, expect, it } from 'vitest'
import { alsoAbout, groupProblems } from '../../src/renderer/src/problem-groups'

const HOME = '/h'

describe('groupProblems', () => {
  it('makes one entry of every sentence about one broken file, with the place of the mistake', () => {
    const file = '/h/My Code/app/.claude/settings.json'
    const groups = groupProblems(
      [`${file} is not valid JSON.`, `${file} is not valid JSON (line 12, column 3), so its hooks cannot be shown or changed.`, `${file} is not valid JSON (line 12, column 3), so enabled plugins and skill overrides are not known.`],
      HOME,
    )
    expect(groups).toEqual([
      {
        key: file,
        cause: 'json',
        title: '{0} is not valid JSON: the mistake is at line 12, column 3, or just before',
        paths: [file],
        text: 'Its hooks cannot be shown or changed. Enabled plugins and skill overrides are not known. SpaceVibe reads it again when you come back to this window.',
      },
    ])
  })

  it('makes one entry of all that macOS blocks, one path for each project', () => {
    const lines = ['a', 'b'].flatMap((name) => [
      `/h/Documents/${name}/.claude/skills cannot be read (blocked by macOS), so its skills cannot be shown.`,
      `/h/Documents/${name}/.claude/agents cannot be read (blocked by macOS), so its agents cannot be shown.`,
      `/h/Documents/${name}/.claude/settings.json cannot be read (blocked by macOS), so its hooks cannot be shown.`,
      `/h/Documents/${name}/.claude/settings.json could not be read.`,
    ])
    const groups = groupProblems(lines, HOME)
    expect(groups).toHaveLength(1)
    expect(groups[0]).toMatchObject({ cause: 'blocked', title: 'macOS does not let SpaceVibe read 2 folders', paths: ['/h/Documents/a', '/h/Documents/b'] })
  })

  it('keeps a closed permission apart from what macOS blocks, and never calls the home folder closed', () => {
    const groups = groupProblems(['/h/Documents/a cannot be read (blocked by macOS), so its skills, agents and hooks cannot be shown.', '/h/.codex/hooks.json cannot be read (permission denied), so its hooks cannot be shown.'], HOME)
    expect(groups.map((g) => [g.cause, g.title, g.paths])).toEqual([
      ['blocked', 'macOS does not let SpaceVibe read {0}', ['/h/Documents/a']],
      ['denied', 'SpaceVibe has no permission to read {0}', ['/h/.codex/hooks.json']],
    ])
    expect(groups[1].text).toContain('Its hooks cannot be shown.')
  })

  it('names a single closed file, and does not hide another problem beside it', () => {
    const groups = groupProblems(['/h/app/.claude/agents/x.md cannot be read (permission denied), so this agent is not shown.', '/h/app/.claude/settings.json cannot be read, so its hooks cannot be shown.'], HOME)
    expect(groups.map((g) => [g.title, g.paths])).toEqual([
      ['SpaceVibe has no permission to read {0}', ['/h/app/.claude/agents/x.md']],
      ['{0} cannot be read, so its hooks cannot be shown.', ['/h/app/.claude/settings.json']],
    ])
    expect(groups[0].text).toContain('This subagent is not shown.')
  })

  it('names a closed folder once, for all the core wanted in it', () => {
    const lines = ['skills', 'agents', 'settings.json', 'settings.local.json'].map((name) => `/h/app/.claude/${name} cannot be read (permission denied for /h/app/.claude), so its hooks cannot be shown.`)
    const groups = groupProblems([...lines, '/h/app/.claude/settings.json is not readable, so SpaceVibe cannot tell what rules it holds.'], HOME)
    expect(groups.map((g) => g.paths)).toEqual([['/h/app/.claude']])
    expect(groupProblems(['/h/.codex/hooks.json cannot be read (permission denied for /h/.codex), so its hooks cannot be shown.', '/h/.codex/config.toml cannot be read, so the hooks in it cannot be shown.'], HOME).map((g) => g.paths)).toEqual([['/h/.codex']])
    expect(alsoAbout(['/h/app/.claude/settings.json is not readable, so SpaceVibe cannot tell what rules it holds.'], lines, HOME)).toEqual(lines)
  })

  it('finds the folder in a sentence about several logs', () => {
    expect(groupProblems(['/h/.codex/sessions holds 3 session logs that could not be read, so new use in them is not counted.'], HOME)[0]).toMatchObject({ title: '{0} holds 3 session logs that could not be read, so new use in them is not counted.', paths: ['/h/.codex/sessions'] })
  })

  it('keeps every other sentence as it is', () => {
    expect(groupProblems(['1 hook of another type is not shown.', '/h/.claude/agents/x.md is ignored by Claude Code because it has no description, so this agent is not shown.', '/h/.codex/sessions could not be read, so new use in its session logs is not counted.'], HOME).map((g) => [g.title, g.paths])).toEqual([
      ['1 hook of another type is not shown.', []],
      ['{0} is ignored by Claude Code because it has no description, so this subagent is not shown.', ['/h/.claude/agents/x.md']],
      ['{0} could not be read, so new use in its session logs is not counted.', ['/h/.codex/sessions']],
    ])
  })

  it('finds what another reader says about the same file, and nothing else', () => {
    const [mine, reason, other, sibling] = ['/h/p/.claude/settings.json could not be read.', '/h/p/.claude/skills cannot be read (blocked by macOS), so its skills cannot be shown.', '/h/q/.claude/settings.json is not valid JSON (line 1, column 2), so its hooks cannot be shown.', '/h/p/.claude/settings.local.json is not valid JSON (line 1, column 2), so its hooks cannot be shown.']
    expect(alsoAbout([mine], [reason, other, sibling], HOME)).toEqual([reason])
    expect(alsoAbout(['/h/q/.claude/settings.json is not valid JSON.'], [reason, other, sibling], HOME)).toEqual([other])
  })
})
