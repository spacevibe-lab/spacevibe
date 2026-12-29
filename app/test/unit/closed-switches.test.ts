import { expect, it } from 'vitest'
import { closedSwitch } from '../../src/main/closed-switches'

it('names a switch that would open the packaged app to another program', () => {
  expect(closedSwitch((name) => name === 'remote-debugging-port')).toBe('remote-debugging-port')
  expect(closedSwitch((name) => name === 'renderer-cmd-prefix')).toBe('renderer-cmd-prefix')
  expect(closedSwitch((name) => name === 'lang')).toBeNull()
})
