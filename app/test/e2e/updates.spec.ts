// The update items of the app menu, in a build with no update source: they say so and nothing is requested (S-R5).
import { expect, test } from '@playwright/test'
import { makeFixtureHome } from '../fixture'
import { launchApp } from '../launch'

test('a build without an update source offers the menu item and says why it cannot check', async () => {
  const home = makeFixtureHome()
  const app = await launchApp(home.env)
  try {
    await app.firstWindow()
    const said = await app.evaluate(async ({ dialog, Menu, session }) => {
      const requests: string[] = []
      const watched = session.fromPartition('updates', { cache: false })
      watched.webRequest.onBeforeRequest((details, callback) => {
        requests.push(details.url)
        callback({ cancel: true })
      })
      const shown = new Promise<string>((resolve) => {
        dialog.showMessageBox = (async (...args: unknown[]) => {
          resolve((args.at(-1) as { message: string }).message)
          return { response: 0, checkboxChecked: false }
        }) as typeof dialog.showMessageBox
      })
      const menu = Menu.getApplicationMenu()!
      const automatic = menu.getMenuItemById('update-automatic')!
      const action = menu.getMenuItemById('update-action')!
      action.click()
      return { action: action.label, automatic: [automatic.enabled, automatic.checked], message: await shown, requests }
    })
    expect(said).toEqual({ action: 'Check for Updates…', automatic: [false, false], message: 'This build has no update source', requests: [] })
  } finally {
    await app.close()
    home.remove()
  }
})

test('the menu does not act on the page behind an update question', async () => {
  const home = makeFixtureHome()
  const app = await launchApp(home.env)
  try {
    await app.firstWindow()
    const sent = await app.evaluate(async ({ BrowserWindow, dialog, Menu }) => {
      const commands: unknown[] = []
      const page = BrowserWindow.getAllWindows()[0].webContents
      const send = page.send.bind(page)
      page.send = (channel, ...args) => (channel === 'menu:command' ? void commands.push(args[0]) : send(channel, ...args))
      let answer = (_: { response: number; checkboxChecked: boolean }) => {}
      dialog.showMessageBox = (() => new Promise((resolve) => (answer = resolve))) as typeof dialog.showMessageBox
      const press = (id: string) => Menu.getApplicationMenu()!.getMenuItemById(id)!.click()
      press('update-action')
      press('find')
      const during = commands.length
      answer({ response: 0, checkboxChecked: false })
      await new Promise((resolve) => setTimeout(resolve, 50))
      press('find')
      return { during, after: commands }
    })
    expect(sent).toEqual({ during: 0, after: ['find'] })
  } finally {
    await app.close()
    home.remove()
  }
})
