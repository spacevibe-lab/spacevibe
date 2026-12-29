// Electron main process: one core connection, the window, and the IPC that forwards the renderer's calls.
import { join } from 'node:path'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { app, BrowserWindow, ipcMain, Menu, shell, session, type MenuItemConstructorOptions } from 'electron'
import { CoreConnection } from './core/connection'
import { closedSwitch } from './closed-switches'
import { readLoginItem, setLoginItem } from './login-item'
import { menuTemplate } from './menu'
import { PAGE_URL, registerPageScheme, servePage } from './page-files'
import { nearestThere, PRIVACY_SETTINGS } from './places'
import { isAsking, startUpdates } from './updater'
import { isCoreMethod, CORE_NOTIFICATIONS, type CoreFailure, type CoreWait } from '../shared/methods'
import type { LoginItem } from '../shared/login-item'
import { isUndoTarget, type MenuCommand, type UndoTarget } from '../shared/menu'

// Before anything else: Chromium opens its debugger, and starts its helpers, only after this file has run.
if (app.isPackaged && closedSwitch((name) => app.commandLine.hasSwitch(name))) process.exit(1)

// The core sits in the app's resources when packaged (EL-R7). SPACEVIBE_CORE_BINARY is honored only in an unpackaged
// development run, as the Swift shell honored it only in a development build.
function coreBinary(): string {
  if (app.isPackaged) return join(process.resourcesPath, 'core', 'winch')
  const fromEnv = process.env.SPACEVIBE_CORE_BINARY
  if (fromEnv && existsSync(fromEnv)) return fromEnv
  return join(app.getAppPath(), '..', '.build', 'winch-core', 'winch')
}

// Runs on a synthetic home keep Chromium's files there: macOS does not find that folder through HOME, and apps that
// share one folder replace each other's caches while they are in use. Honored only in an unpackaged run.
if (!app.isPackaged && process.env.WINCH_USER_DATA) app.setPath('userData', process.env.WINCH_USER_DATA)

registerPageScheme()

const connection = new CoreConnection({
  binary: coreBinary(),
  env: process.env,
  client: { name: 'winch-electron', version: app.getVersion() },
})

connection.on('notification', (method: string, params: unknown) => {
  if (!(CORE_NOTIFICATIONS as readonly string[]).includes(method)) return
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send('core:notification', method, params)
})

connection.on('wait', (wait: CoreWait) => {
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send('core:wait', wait)
})
ipcMain.handle('core:wait', (): CoreWait => connection.wait)
ipcMain.handle('core:restart', () => connection.restart())

// The two ways to where a file problem is repaired. Finder only selects the file and never opens it (S-R4), and the
// address of the settings pane is fixed here, so the page cannot name another one.
ipcMain.handle('file:show', async (_event, path: unknown) => {
  const there = await nearestThere(path)
  if (there) shell.showItemInFolder(there)
})
ipcMain.handle('privacy:open', async () => {
  if (process.platform === 'darwin') await shell.openExternal(PRIVACY_SETTINGS)
})

type Reply = { ok: true; result: unknown } | { ok: false; failure: CoreFailure }

function toFailure(error: unknown): CoreFailure {
  const f = error as Partial<CoreFailure>
  if (typeof f?.code === 'number' && typeof f.message === 'string') return { code: f.code, status: f.status, message: f.message }
  return { code: -32603, message: 'SpaceVibe could not reach its core.' }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

// The bridge refuses any method outside the table and any params that are not an object (EL-R2, EL-A4).
ipcMain.handle('core:call', async (_event, method: unknown, params: unknown): Promise<Reply> => {
  if (!isCoreMethod(method)) return { ok: false, failure: { code: -32601, message: 'Unknown method.' } }
  if (params !== undefined && !isPlainObject(params)) return { ok: false, failure: { code: -32602, message: 'Params must be an object.' } }
  try {
    return { ok: true, result: await connection.call(method, params) }
  } catch (error) {
    return { ok: false, failure: toFailure(error) }
  }
})

ipcMain.handle('core:identity', async (): Promise<Reply> => {
  try {
    return { ok: true, result: { ...(await connection.coreIdentity()), home: homedir() } }
  } catch (error) {
    return { ok: false, failure: toFailure(error) }
  }
})

// Open at login is macOS's own setting, so it goes past the core and has no journal entry.
function loginItemReply(run: () => LoginItem): Reply {
  try {
    return { ok: true, result: run() }
  } catch {
    return { ok: false, failure: { code: -32603, message: 'SpaceVibe could not ask macOS about its login items.' } }
  }
}
ipcMain.handle('login-item:read', (): Reply => loginItemReply(() => readLoginItem(app)))
ipcMain.handle('login-item:set', (_event, on: unknown): Reply => {
  if (typeof on !== 'boolean') return { ok: false, failure: { code: -32602, message: 'Params must be true or false.' } }
  return loginItemReply(() => setLoginItem(app, on))
})

// A menu item's label cannot change once it is built, so the bar is built again when what Undo would do, or an update, changes.
let undoTarget: UndoTarget = null
let updateItems: () => MenuItemConstructorOptions[] = () => []
function showMenu() {
  const send = (command: MenuCommand) => {
    if (isAsking()) return
    const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
    win?.webContents.send('menu:command', command)
  }
  Menu.setApplicationMenu(Menu.buildFromTemplate(menuTemplate(undoTarget, send, updateItems())))
}
function setMenu(undo: UndoTarget) {
  undoTarget = undo
  showMenu()
}
ipcMain.on('menu:undo', (_event, undo: unknown) => {
  if (isUndoTarget(undo)) setMenu(undo)
})

function createWindow(): BrowserWindow {
  const isMac = process.platform === 'darwin'
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 600,
    show: false,
    backgroundColor: '#0f0f0f',
    title: 'SpaceVibe',
    ...(isMac ? { titleBarStyle: 'hiddenInset' as const, trafficLightPosition: { x: 18, y: 18 } } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
    },
  })

  // No navigation away from the app and no windows or links opened by content (EL-R3).
  win.webContents.on('will-navigate', (event, url) => {
    if (url !== win.webContents.getURL()) event.preventDefault()
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

  win.once('ready-to-show', () => {
    if (process.env.WINCH_HEADLESS !== '1') win.show()
  })

  win.on('closed', () => setMenu(null)) // on macOS the menu bar outlives the window

  // A page that is closed, reloaded or crashed never says that it stopped following Activity, and on macOS the core
  // outlives the window, so it would go on reading the logs for nobody.
  const leaveActivity = () => void connection.call('activity.unsubscribe').catch(() => {})
  win.on('closed', leaveActivity)
  win.webContents.on('did-navigate', leaveActivity)
  win.webContents.on('render-process-gone', leaveActivity)

  const devUrl = process.env.ELECTRON_RENDERER_URL
  if (!app.isPackaged && devUrl) void win.loadURL(devUrl)
  else void win.loadURL(PAGE_URL)
  return win
}

app.whenReady().then(() => {
  // Built pages allow only their own files; the dev server needs its own origin and websocket for reloads.
  const devUrl = !app.isPackaged ? process.env.ELECTRON_RENDERER_URL : undefined
  const connect = devUrl ? ` ${devUrl} ${devUrl.replace(/^http/, 'ws')}` : ''
  const script = devUrl ? "'self' 'unsafe-inline'" : "'self'"
  const csp = `default-src 'self'; script-src ${script}; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'${connect}; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`
  const ses = session.defaultSession
  servePage(ses.protocol, join(__dirname, '../renderer'), csp)
  if (devUrl) {
    ses.webRequest.onHeadersReceived((details, callback) => {
      callback({ responseHeaders: { ...details.responseHeaders, 'Content-Security-Policy': [csp] } })
    })
  }
  // The app asks for no permission (camera, notifications, …), and a page that looks is told it has none.
  ses.setPermissionRequestHandler((_wc, _permission, callback) => callback(false))
  ses.setPermissionCheckHandler(() => false)
  // Chromium downloads a spelling dictionary from Google at the start even with `spellcheck` off in every window. With
  // no language it does not (S-R5); macOS brings its own and ignores this.
  ses.setSpellCheckerLanguages([])

  updateItems = startUpdates(showMenu)
  setMenu(null)
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('before-quit', () => connection.close())
