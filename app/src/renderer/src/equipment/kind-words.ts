// The two pages that share ItemPage differ only in these words. Each set follows its own approved mock (SB1, SA2).
import type { ItemKind } from '@shared/wire'
import type { PageKey } from '../pages'

export interface KindWords {
  page: PageKey
  one: string
  many: string
  column: string
  purpose: string // what the page is for (GD2)
  plugin: (owner: string) => string // where a plugin's item comes from, on its row
  readOnly: (owner: 'plugin' | 'project') => string // the lock's hint
  empty: string
}

export const KIND_WORDS: Record<ItemKind, KindWords> = {
  skill: {
    page: 'skills',
    one: 'skill',
    many: 'skills',
    column: 'Skill',
    purpose: 'Instructions an agent reads when a task calls for them',
    plugin: (owner) => owner,
    readOnly: (owner) => `Belongs to a ${owner}: no Add or Remove`,
    empty: "Skills in your agents' skills folders show here.",
  },
  agent: {
    page: 'subagents',
    one: 'subagent',
    many: 'subagents',
    column: 'Subagent',
    purpose: 'Helpers an agent hands a task to, each with its own context',
    plugin: (owner) => `${owner} plugin`,
    readOnly: (owner) => `Belongs to a ${owner}: no Add or Remove`,
    empty: "Subagents in your agents' agents folders show here.",
  },
}
