import { describe, expect, it } from 'vitest'
import { autoSkips, modeWords } from '../../src/renderer/src/rules/permission-mode'
import type { PermissionMode, RuleScope } from '../../src/shared/wire'

const words = (scope: RuleScope, mode: Partial<PermissionMode>, known = true) => {
  const w = modeWords({ scope, known, mode: { default: null, bypassOff: false, autoOff: false, ...mode } })
  return w && { title: [w.lead, w.mode, w.after].filter(Boolean).join(' '), open: !!w.open, text: w.text, tag: w.tag }
}

describe('modeWords', () => {
  it('marks only a global bypassPermissions that nothing blocks', () => {
    expect(words('global', { default: 'bypassPermissions' })).toMatchObject({ title: 'Claude Code starts in bypassPermissions', open: true })
    expect(words('global', { default: 'bypassPermissions', bypassOff: true })).toMatchObject({ title: 'The global file names bypassPermissions but blocks it', open: false })
    for (const mode of ['default', 'acceptEdits', 'plan', 'auto', 'dontAsk'] as const) expect(words('global', { default: mode })).toMatchObject({ title: `Claude Code starts in ${mode}`, open: false })
  })

  it('says that no mode means auto, unless the file turns auto off', () => {
    expect(words('global', {})?.text).toContain('version 2.1.283 and later start in auto mode')
    for (const mode of [null, 'auto'] as const) expect(words('global', { default: mode, autoOff: true })?.title).toBe('Claude Code starts in default because auto mode is turned off')
  })

  it("says that a project's auto or bypassPermissions is ignored, and what a session starts in instead", () => {
    const bypass = words('project', { default: 'bypassPermissions' })
    expect(bypass).toMatchObject({ title: 'Sets bypassPermissions but it is ignored', tag: 'bypassPermissions ignored', open: false })
    expect(bypass?.text).toContain('If no other file sets a mode, terminal sessions here start in default. Versions before 2.1.257 do take it.')
    expect(words('project', { default: 'bypassPermissions', bypassOff: true })?.text).not.toContain('2.1.257')
    expect(words('local', { default: 'auto' })?.tag).toBe('auto ignored')
    expect(words('project', { default: 'acceptEdits' })).toMatchObject({ title: 'Sets acceptEdits', tag: 'mode acceptEdits' })
    expect(words('project', {})).toBeNull()
  })

  it("says what a project's file turns off, with and without a mode", () => {
    expect(words('project', { autoOff: true })).toMatchObject({ title: 'Turns off auto mode', tag: 'auto mode off' })
    expect(words('local', { bypassOff: true })?.tag).toBe('bypassPermissions off')
    expect(words('local', { autoOff: true, bypassOff: true })?.text).toContain('do not start in auto mode or bypassPermissions')
    expect(words('project', { default: 'plan', autoOff: true })?.text).toContain('It also keeps sessions here out of auto mode.')
  })

  it('never takes an unread file or an unknown mode for one without a mode', () => {
    expect(words('global', {}, false)?.title).toBe('Permission mode of Claude Code not known')
    expect(words('global', { default: 'unknown' })?.title).toBe('Permission mode of Claude Code not known')
    expect(words('local', { default: 'unknown' })?.tag).toBe('mode not known')
    expect(words('project', {}, false)).toBeNull()
  })
})

it('knows the rules auto mode sets aside', () => {
  const skips = (rule: string, wide: boolean, verdict: 'allow' | 'deny' = 'allow') => autoSkips({ rule, wide, verdict })
  expect([skips('Bash', true), skips('Bash(*)', true)]).toEqual([true, true])
  expect([skips('Bash(git:*)', false), skips('Read', true), skips('Bash', true, 'deny')]).toEqual([false, false, false])
})
