// The page has an address of its own, app://ui/, that answers with the built renderer's files and nothing else. On
// file:// the page could read every file of the person who runs the app.
import { readFile } from 'node:fs/promises'
import { extname, join, sep } from 'node:path'
import { protocol, type Protocol } from 'electron'

const SCHEME = 'app'
const ORIGIN = `${SCHEME}://ui`
export const PAGE_URL = `${ORIGIN}/index.html`

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}

// Electron takes this only before the app is ready.
export function registerPageScheme() {
  protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }])
}

// The file an address names, or null when it is not one of the page's: another host, a path that leaves the folder, also
// one written with %2f or a backslash, or a kind of file the page does not have.
export function pageFile(folder: string, address: string): { path: string; type: string } | null {
  let name: string
  try {
    const url = new URL(address)
    if (url.protocol !== `${SCHEME}:` || url.host !== 'ui') return null
    name = decodeURIComponent(url.pathname)
  } catch {
    return null
  }
  if (/[\\\0]/.test(name)) return null
  const path = join(folder, name)
  const type = TYPES[extname(path)]
  return type && path.startsWith(folder + sep) ? { path, type } : null
}

export function servePage(to: Protocol, folder: string, csp: string) {
  to.handle(SCHEME, async (request) => {
    const file = request.method === 'GET' ? pageFile(folder, request.url) : null
    const body = file && (await readFile(file.path).catch(() => null))
    if (!body) return new Response(null, { status: 404 })
    return new Response(new Uint8Array(body), {
      headers: { 'Content-Type': file.type, 'Content-Security-Policy': csp, 'X-Content-Type-Options': 'nosniff' },
    })
  })
}
