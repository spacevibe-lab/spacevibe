// The only door between the renderer and the core. It exposes `window.winch` with a fixed method list and no Node
// API (EL-R2, EL-R3); the main process checks the list again.
import { contextBridge, ipcRenderer } from 'electron'
import { isMenuCommand } from '../shared/menu'
import { CORE_NOTIFICATIONS, isCoreMethod, type CoreFailure, type CoreWait, type WinchBridge } from '../shared/methods'

type Reply = { ok: true; result: unknown } | { ok: false; failure: CoreFailure }

function unwrap<T>(reply: Reply): T {
  if (reply.ok) return reply.result as T
  throw reply.failure
}

const bridge: WinchBridge = {
  async call(method, params) {
    if (!isCoreMethod(method)) throw { code: -32601, message: 'Unknown method.' } satisfies CoreFailure
    return unwrap(await ipcRenderer.invoke('core:call', method, params))
  },
  async identity() {
    return unwrap(await ipcRenderer.invoke('core:identity'))
  },
  onWait(listener) {
    const handler = (_event: unknown, wait: CoreWait) => listener(wait)
    ipcRenderer.on('core:wait', handler)
    void ipcRenderer.invoke('core:wait').then(listener)
    return () => ipcRenderer.removeListener('core:wait', handler)
  },
  async restartCore() {
    await ipcRenderer.invoke('core:restart')
  },
  async showInFinder(path) {
    await ipcRenderer.invoke('file:show', path)
  },
  async openPrivacySettings() {
    await ipcRenderer.invoke('privacy:open')
  },
  async loginItem() {
    return unwrap(await ipcRenderer.invoke('login-item:read'))
  },
  async setLoginItem(on) {
    return unwrap(await ipcRenderer.invoke('login-item:set', on))
  },
  on(name, listener) {
    if (!(CORE_NOTIFICATIONS as readonly string[]).includes(name)) return () => {}
    const handler = (_event: unknown, method: string, params: unknown) => {
      if (method === name) listener(params)
    }
    ipcRenderer.on('core:notification', handler)
    return () => ipcRenderer.removeListener('core:notification', handler)
  },
  onMenu(listener) {
    const handler = (_event: unknown, command: unknown) => {
      if (isMenuCommand(command)) listener(command)
    }
    ipcRenderer.on('menu:command', handler)
    return () => ipcRenderer.removeListener('menu:command', handler)
  },
  setMenuUndo(target) {
    ipcRenderer.send('menu:undo', target)
  },
}

contextBridge.exposeInMainWorld('winch', bridge)
