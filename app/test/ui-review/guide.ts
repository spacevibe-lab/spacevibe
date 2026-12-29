// How It Works open (GD2): the same two states for every page that has it.
import type { Page } from '@playwright/test'
import type { State } from './states'

const open = (page: Page) => page.getByRole('button', { name: 'How It Works' }).click()

export const guideStates = (home?: State['home']): State[] => [
  { name: 'guide', about: 'How It Works open', home, go: open },
  { name: 'guide-small', about: 'the same over the page in the smallest window', size: [960, 600], home, go: open },
]
