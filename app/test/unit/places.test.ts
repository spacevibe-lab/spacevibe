import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { nearestThere } from '../../src/main/places'

it('shows the file, else the nearest folder that is there, and nothing for what is no absolute path', () => {
  const dir = mkdtempSync(join(tmpdir(), 'winch-places-'))
  mkdirSync(join(dir, 'a'))
  expect(nearestThere(join(dir, 'a'))).toBe(join(dir, 'a'))
  expect(nearestThere(join(dir, 'a', 'gone', 'x.json'))).toBe(join(dir, 'a'))
  for (const bad of ['a/b', 'file:///etc', '', 7, null, undefined]) expect(nearestThere(bad)).toBeNull()
  rmSync(dir, { recursive: true })
})
