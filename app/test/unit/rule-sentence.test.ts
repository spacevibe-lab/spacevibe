import { describe, expect, it } from 'vitest'
import { ruleSentence } from '../../src/renderer/src/rules/rule-sentence'
import type { Verdict } from '../../src/shared/wire'

const say = (verdict: Verdict, rule: string, wide = false, over = {}) =>
  ruleSentence({ rule, verdict, wide, valid: true, masked: false, ...over })?.map((p) => (typeof p === 'string' ? p : `<${p.code}>`)).join('') ?? null

describe('ruleSentence', () => {
  it('says what each verdict does with a command', () => {
    expect(say('allow', 'Bash(git status:*)')).toBe('Lets Claude Code run a command that starts with <git status> without asking you.')
    expect(say('ask', 'Bash(git push *)')).toBe('Claude Code asks you before it runs a command that starts with <git push>.')
    expect(say('deny', 'Bash(npm run test:unit)')).toBe('Stops Claude Code from running the command <npm run test:unit>.')
    expect(say('deny', 'Bash(git * main)')).toBe('Stops Claude Code from running a command that matches <git * main>.')
    expect(say('deny', 'Bash(git * push:*)')).toBe('Stops Claude Code from running a command that matches <git * push:*>.')
  })

  it('names files, sites and MCP tools', () => {
    expect(say('deny', 'Read(.env*)')).toBe('Stops Claude Code from reading a file that matches <.env*>.')
    expect(say('ask', 'Edit(~/.ssh/**)')).toBe('Claude Code asks you before it changes a file that matches <~/.ssh/**>.')
    expect(say('allow', 'WebFetch(domain:github.com)')).toBe('Lets Claude Code open a page from <github.com> without asking you.')
    expect(say('ask', 'WebFetch(domain:*.github.com)')).toBe('Claude Code asks you before it opens a page of a site that matches <*.github.com>.')
    expect(say('allow', 'mcp__linear', true)).toBe('Lets Claude Code use any tool of the MCP server <linear> without asking you.')
    expect(say('deny', 'mcp__exa__web_search')).toBe('Stops Claude Code from using the tool <web_search> of the MCP server <exa>.')
  })

  it('says how far an allow of a whole file tool surely goes', () => {
    expect(say('allow', 'Bash', true)).toBe('Lets Claude Code use the <Bash> tool without asking you.')
    expect(say('allow', 'Edit', true)).toBe('Lets Claude Code use the <Edit> tool without asking you.')
    expect(say('allow', 'Edit(*)', true)).toBe('Lets Claude Code use the <Edit> tool without asking you, at least in its working folders.')
    expect(say('deny', 'Edit(*)', true)).toBe('Stops Claude Code from using the <Edit> tool.')
  })

  it('says nothing about a rule whose effect it does not know', () => {
    for (const rule of ['Write(docs/**)', 'Grep(docs/**)', 'Bash(command:rm *)', 'Agent(Explore)', 'WebFetch(github.com)', 'mcp__exa(x)', 'Bash()', '???']) expect(say('deny', rule), rule).toBeNull()
    expect(say('deny', 'Bash(curl •••:*)', false, { masked: true })).toBeNull()
    expect(say('deny', 'Bash(ls)', false, { valid: false })).toBeNull()
  })

  it('says nothing about an MCP rule with a wildcard in a name', () => {
    expect(say('allow', 'mcp__*')).toBeNull()
    expect(say('deny', 'mcp__exa__get_*')).toBeNull()
    expect(say('deny', 'mcp__exa__*', true)).toBe('Stops Claude Code from using any tool of the MCP server <exa>.')
  })
})
