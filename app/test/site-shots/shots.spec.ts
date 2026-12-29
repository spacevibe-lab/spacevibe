// The app as the public page shows it: real pages on a synthetic home (S-R2), in the states the UI review already knows.
import { test, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { makeFixtureHome } from '../fixture'
import { launchApp } from '../launch'
import { PAGES } from '../ui-review/states'

const out = process.env.WINCH_SITE_SHOTS
if (!out) throw new Error('Run through scripts/site-shots.sh')
mkdirSync(out, { recursive: true })

type Box = { x: number; y: number; width: number; height: number }
type Cut = (page: Page, size: [number, number]) => Promise<Box>

const box = async (page: Page, selector: string): Promise<Box> => {
  const found = await page.locator(selector).first().boundingBox()
  if (!found) throw new Error(`${selector} is not on the page`)
  return found
}
const HEADER = 52 // the breadcrumb bar over a page
const whole: Cut = async (_page, [width, height]) => ({ x: 0, y: 0, width, height })
/** Everything right of the sidebar and under the breadcrumb, down to `height`. */
const content = (height: number): Cut => async (_page, [width]) => ({ x: 256, y: HEADER, width: width - 256, height })
/** The left part of a page, wide enough to read on a phone. */
const phone = (height: number, width = 440): Cut => async (page) => {
  const title = await box(page, 'main h1')
  return { x: title.x - 20, y: title.y - 20, width, height }
}
/** The same cut with the page scrolled to its figures, for a page whose list starts below the cut. */
const fromFigures = (cut: Cut): Cut => async (page, size) => {
  const figures = page.locator('main [role="group"][aria-label="Summary"]').first()
  await figures.evaluate((el) => {
    el.style.scrollMarginTop = '20px'
    el.scrollIntoView({ block: 'start', behavior: 'instant' })
  })
  const { y } = (await figures.boundingBox())!
  return { ...(await cut(page, size)), y: y - 20 }
}
/** The detail panel, from its top. */
const panel = (height: number): Cut => async (page) => ({ ...(await box(page, '[role="complementary"], aside')), height })

/** The states of a page the site shows: the whole window of the first screen, and the page alone beside its text. */
const TOUR: { page: string; state: string }[] = [
  { page: 'inbox', state: 'inbox' },
  { page: 'skills', state: 'panel' },
  { page: 'hooks', state: 'panel' },
  { page: 'mcp', state: 'panel' },
  { page: 'rules', state: 'file' },
  { page: 'limits', state: 'list' },
  { page: 'usage', state: 'list' },
  { page: 'activity', state: 'session' },
  { page: 'storage', state: 'picked' },
]
const ROWS: { page: string; state: string }[] = [
  { page: 'hooks', state: 'list' },
  { page: 'rules', state: 'list' },
  { page: 'mcp', state: 'list' },
  { page: 'skills', state: 'never-ran' },
  { page: 'limits', state: 'list' },
  { page: 'usage', state: 'list' },
  { page: 'activity', state: 'failures' },
  { page: 'storage', state: 'picked' },
]

// The permission mode stands above the figures of Rules and would push every rule out of the picture.
const rowCuts = (page: string): Record<string, Cut> => {
  const from = page === 'rules' ? fromFigures : (cut: Cut) => cut
  return { [`row-${page}`]: from(content(480)), [`phone-${page}`]: from(phone(400)) }
}

type Shot = { page: string; state: string; size: [number, number]; cuts: Record<string, Cut> }
const SHOTS: Shot[] = [
  ...TOUR.map(({ page, state }): Shot => ({ page, state, size: [1280, 800], cuts: { [`window-${page}`]: whole } })),
  ...ROWS.map(({ page, state }): Shot => ({ page, state, size: [960, 800], cuts: rowCuts(page) })),
  { page: 'activity', state: 'sessions', size: [960, 800], cuts: { 'phone-sessions': phone(400) } },
  { page: 'inbox', state: 'inbox', size: [960, 800], cuts: { 'phone-inbox': phone(400) } },
  { page: 'skills', state: 'panel', size: [1280, 800], cuts: { add: panel(330) } },
]

for (const shot of SHOTS) {
  test(Object.keys(shot.cuts).join(', '), async () => {
    const target = PAGES[shot.page]
    const state = target?.states.find((s) => s.name === shot.state)
    if (!target || !state) throw new Error(`no state ${shot.state} of ${shot.page}`)
    const home = makeFixtureHome()
    const restore = state.home?.(home)
    const app = await launchApp(home.env)
    try {
      const page = await app.firstWindow()
      const [width, height] = shot.size
      await page.setViewportSize({ width, height })
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: false })
      // A Mac draws no standing scrollbar.
      await page.addStyleTag({ content: '*::-webkit-scrollbar{display:none}*{scrollbar-width:none!important}' })
      await page.locator('[data-slot="sidebar-menu-button"]').filter({ has: page.getByText(target.label, { exact: true }) }).click()
      await target.ready(page)
      await state.go?.(page)
      await page.mouse.move(0, 0)
      await page.waitForTimeout(500)
      for (const [name, cut] of Object.entries(shot.cuts)) {
        const clip = { ...(await cut(page, shot.size)), scale: 1 }
        const { data } = await cdp.send('Page.captureScreenshot', { format: 'webp', quality: 88, clip })
        writeFileSync(join(out, `${name}.webp`), Buffer.from(data, 'base64'))
      }
    } finally {
      await app.close()
      restore?.()
      home.remove()
    }
  })
}
