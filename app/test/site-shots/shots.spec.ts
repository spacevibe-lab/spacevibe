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
/** The detail panel, from its top. */
const panel = (height: number): Cut => async (page) => ({ ...(await box(page, '[role="complementary"], aside')), height })

const SHOTS: { page: string; state: string; size: [number, number]; then?: (page: Page) => Promise<void>; cuts: Record<string, Cut> }[] = [
  { page: 'inbox', state: 'inbox', size: [1280, 860], cuts: { inbox: whole, 'inbox-phone': phone(620) } },
  { page: 'hooks', state: 'panel', size: [1280, 860], cuts: { hooks: content(808), 'hooks-phone': panel(470) } },
  { page: 'rules', state: 'file', size: [1280, 860], cuts: { rules: panel(640) } },
  { page: 'skills', state: 'panel', size: [1280, 860], cuts: { skills: content(640), 'skills-phone': panel(330) } },
  { page: 'skills', state: 'never-ran', size: [1100, 860], cuts: { never: content(640) } },
  {
    page: 'skills',
    state: 'never-ran',
    size: [1280, 860],
    then: (page) => page.locator('[role="option"][data-name="webapp-testing"]').click({ position: { x: 40, y: 20 } }),
    cuts: { 'never-phone': panel(330) },
  },
  { page: 'usage', state: 'list-small', size: [960, 860], cuts: { usage: content(590), 'usage-phone': phone(560) } },
  { page: 'limits', state: 'list', size: [1100, 860], cuts: { limits: content(808), 'limits-phone': phone(460) } },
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
      await shot.then?.(page)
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
