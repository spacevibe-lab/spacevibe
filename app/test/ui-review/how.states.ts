// How Agents Work (GD1). Its approved mock is a picture, so no state names a mock file.
import { expect } from '@playwright/test'
import type { PageStates } from './states'

export const howStates: PageStates = {
  label: 'How Agents Work',
  ready: async (page) => {
    await expect(page.locator('main h1')).toBeVisible()
    await expect(page.getByRole('button', { name: /^Rules \d/ })).toBeVisible({ timeout: 20_000 })
  },
  moving: () => [],
  states: [
    { name: 'page', about: 'the page' },
    { name: 'page-small', about: 'the smallest window', size: [960, 600] },
    { name: 'page-wide', about: 'a wide window', size: [1728, 1000] },
    { name: 'tile-hover', about: 'the pointer on a tile', pointer: true, go: (page) => page.getByRole('button', { name: /^Skills \d/ }).last().hover() },
    { name: 'tile-focus', about: 'keyboard focus on a tile', go: async (page) => {
      await page.getByRole('button', { name: /^Skills \d/ }).last().focus()
      await page.keyboard.press('Tab')
    } },
    { name: 'core-failed', about: 'the core cannot start: no figures, and why', core: '#!/bin/sh\nexit 1\n', open: false, go: (page) => expect(page.getByRole('button', { name: 'Try Again' })).toBeVisible({ timeout: 30_000 }) },
  ],
}
