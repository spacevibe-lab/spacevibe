#!/usr/bin/env node
// Draws Resources/AppIcon.iconset from the two icon drawings. Run it after changing either, and commit the pictures:
//
//   node scripts/render-icon.mjs
//
// A browser draws them, because the shadows are SVG filters that macOS's own SVG reader leaves out. It needs Playwright's
// Chromium: `cd app && npx playwright install chromium`, once. The canvas is Apple's macOS grid, an 824 squircle on 1024.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const root = new URL('../', import.meta.url)
const { chromium } = createRequire(new URL('app/package.json', root))('@playwright/test')
const drawing = (name) => `data:image/svg+xml;base64,${readFileSync(new URL(`Resources/${name}.svg`, root)).toString('base64')}`
const full = drawing('AppIcon')
const small = drawing('AppIcon-small') // 32 px and less: no light or shadow, a larger mark
const out = new URL('Resources/AppIcon.iconset/', root)
mkdirSync(out, { recursive: true })

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
const page = await browser.newPage()
for (const points of [16, 32, 128, 256, 512]) {
  for (const scale of [1, 2]) {
    const pixels = points * scale
    const png = await page.evaluate(async ([src, size]) => {
      const image = new Image()
      image.src = src
      await image.decode()
      // Drawn at 1024 and halved down, so that small sizes are averaged and not sampled.
      let from = Object.assign(document.createElement('canvas'), { width: 1024, height: 1024 })
      from.getContext('2d').drawImage(image, 0, 0, 1024, 1024)
      while (from.width > size) {
        const half = Object.assign(document.createElement('canvas'), { width: from.width / 2, height: from.height / 2 })
        half.getContext('2d').drawImage(from, 0, 0, half.width, half.height)
        from = half
      }
      return from.toDataURL('image/png').split(',')[1]
    }, [pixels <= 32 ? small : full, pixels])
    const file = new URL(`icon_${points}x${points}${scale === 2 ? '@2x' : ''}.png`, out)
    writeFileSync(file, Buffer.from(png, 'base64'))
    console.log(fileURLToPath(file))
  }
}
await browser.close()
