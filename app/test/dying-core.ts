// A stand-in core that passes every line on to the real core, but dies in place of answering the first copy of the skill
// `name`, once the real core has written it.
import { execPath } from 'node:process'
import { coreBinary } from './fixture'

export const dyingCore = (name: string) => `#!${execPath}
const { spawn } = require('node:child_process')
const lines = (stream, each) => require('node:readline').createInterface({ input: stream }).on('line', each)
const core = spawn(${JSON.stringify(coreBinary())}, process.argv.slice(2), { stdio: ['pipe', 'pipe', 'inherit'] })
let last
lines(process.stdin, (line) => {
  const { id, method, params } = JSON.parse(line)
  if (method === 'loadout.copyTo' && JSON.stringify(params).includes(${JSON.stringify(name)})) last = id
  core.stdin.write(line + '\\n')
}).on('close', () => {
  core.stdin.end()
  process.exit(0)
})
lines(core.stdout, (line) => {
  if (last !== undefined && JSON.parse(line).id === last) {
    core.kill()
    process.exit(1)
  }
  process.stdout.write(line + '\\n')
})
core.on('exit', (code) => process.exit(code ?? 1))
`
