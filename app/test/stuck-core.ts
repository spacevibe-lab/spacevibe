// A stand-in core that passes every line on to the real core until the file `stuck` exists. Then it takes what comes and says
// nothing any more, as a core that hangs does. A new one that starts after `stuck` is gone works.
import { execPath } from 'node:process'
import { coreBinary } from './fixture'

export const stuckCore = (stuck: string) => `#!${execPath}
const { existsSync } = require('node:fs')
const { spawn } = require('node:child_process')
const lines = (stream, each) => require('node:readline').createInterface({ input: stream }).on('line', each)
const core = spawn(${JSON.stringify(coreBinary())}, process.argv.slice(2), { stdio: ['pipe', 'pipe', 'inherit'] })
let dead = false
const hangs = () => (dead ||= existsSync(${JSON.stringify(stuck)}))
lines(process.stdin, (line) => hangs() || core.stdin.write(line + '\\n')).on('close', () => {
  core.stdin.end()
  process.exit(0)
})
lines(core.stdout, (line) => hangs() || process.stdout.write(line + '\\n'))
core.on('exit', (code) => process.exit(code ?? 1))
`
