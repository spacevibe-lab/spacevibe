import { describe, expect, it } from 'vitest'
import { autoSkips, modeWords } from '../../src/renderer/src/rules/permission-mode'
import type { PermissionMode, RuleScope } from '../../src/shared/wire'

const words = (scope: RuleScope, mode: Partial<PermissionMode>, known = true) => {
  const w = modeWords({ scope, known, mode: { default: null, bypassOff: false, autoOff: false, ...mode } })
  return w && { title: [w.lead, w.mode, w.after].filter(Boolean).join(' '), open: !!w.open, text: w.text }
}

describe('modeWords', () => {
  it('marks only a global bypassPermissions that nothing blocks', () => {
    expect(words('global', { default: 'bypassPermissions' })).toMatchObject({ title: 'Sessions start in bypassPermissions', open: true })
    expect(words('global', { default: 'bypassPermissions', bypassOff: true })).toMatchObject({ title: 'Names bypassPermissions but blocks it', open: false })
    for (const mode of ['default', 'acceptEdits', 'plan', 'auto', 'dontAsk'] as const) expect(words('global', { default: mode })).toMatchObject({ title: `Sessions start in ${mode}`, open: false })
  })

  it('says that no mode means auto, unless the file turns auto off', () => {
    expect(words('global', {})?.text).toContain('auto mode from Claude Code 2.1.283')
    for (const mode of [null, 'auto'] as const) expect(words('global', { default: mode, autoOff: true })?.title).toBe('Sessions start in default because auto mode is turned off')
  })

  it("says that a project's file cannot choose auto or bypassPermissions", () => {
    expect(words('project', { default: 'bypassPermissions' })).toMatchObject({ title: 'Names bypassPermissions with no effect', open: false })
    expect(words('local', { default: 'auto' })?.title).toBe('Names auto with no effect')
    expect(words('project', { default: 'acceptEdits' })?.title).toBe('Sessions start in acceptEdits')
    expect(words('project', {})).toBeNull()
  })

  it('never takes an unread file or an unknown mode for one without a mode', () => {
    expect(words('global', {}, false)?.title).toBe('Permission mode not known')
    expect(words('global', { default: 'unknown' })?.title).toBe('Permission mode not known')
    expect(words('project', {}, false)).toBeNull()
  })
})

it('knows the rules auto mode sets aside', () => {
  const skips = (rule: string, wide: boolean, verdict: 'allow' | 'deny' = 'allow') => autoSkips({ rule, wide, verdict })
  expect([skips('Bash', true), skips('Bash(*)', true)]).toEqual([true, true])
  expect([skips('Bash(git:*)', false), skips('Read', true), skips('Bash', true, 'deny')]).toEqual([false, false, false])
})
