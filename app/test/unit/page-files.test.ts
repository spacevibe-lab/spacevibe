import { expect, test, vi } from 'vitest'

vi.mock('electron', () => ({ protocol: {} }))
const { pageFile } = await import('../../src/main/page-files')

const folder = '/app/out/renderer'
const at = (address: string) => pageFile(folder, address)?.path ?? null

test('an address of the page is a file in its folder', () => {
  expect(pageFile(folder, 'app://ui/index.html')).toEqual({ path: `${folder}/index.html`, type: 'text/html; charset=utf-8' })
  expect(at('app://ui/assets/index-S4.css?v=1#top')).toBe(`${folder}/assets/index-S4.css`)
})

test('no address leaves the folder', () => {
  for (const address of [
    'app://ui/..%2fmain%2findex.js',
    'app://ui/%2e%2e%2fmain%2findex.js',
    'app://ui/assets/..%2f..%2fmain%2findex.js',
    'app://ui/..%5cmain%5cindex.js',
    'app://ui/..%2frenderer-old%2findex.html',
    'app://ui/index.html%00.js',
    'app://ui/%zz.js',
  ]) {
    expect(at(address), address).toBeNull()
  }
  // Written plainly, the dots are gone before the path is read.
  expect(at('app://ui/../main/index.js')).toBe(`${folder}/main/index.js`)
})

test('another host, scheme or kind of file is refused', () => {
  for (const address of ['app://other/index.html', 'file:///app/out/renderer/index.html', 'app://ui/', 'app://ui/assets', 'app://ui/notes.txt', 'nonsense']) {
    expect(at(address), address).toBeNull()
  }
})
