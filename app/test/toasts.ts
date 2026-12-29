// Puts the pointer on the newest toast, which spreads the toasts so that the older ones can be clicked.
import { expect, type Locator } from '@playwright/test'

// A new toast slides in from below. A pointer put on it before that ends is left under it, and the toasts close again
// with the newest one over the Undo of the others, so this waits for the slide first.
export async function spreadToasts(newest: Locator) {
  await expect(newest).toHaveAttribute('data-mounted', 'true')
  await newest.evaluate((toast) => Promise.allSettled(toast.getAnimations().map((slide) => slide.finished)))
  await newest.hover()
  await expect(newest).toHaveAttribute('data-expanded', 'true')
}
