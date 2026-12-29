// A stand-in core that passes every line on to the real core and writes the name of each `activity.*` request to the file
// `log`, so that a test can see what the core was asked once no page is left to ask.
import { execPath } from 'node:process'
import { coreBinary } from './fixture'

export const activityLogCore = (log: string) => `#!${execPath}
const { appendFileSync } = require('node:fs')
const { spawn } = require('node:child_process')
const core = spawn(${JSON.stringify(coreBinary())}, process.argv.slice(2), { stdio: ['pipe', 'inherit', 'inherit'] })
require('node:readline').createInterface({ input: process.stdin }).on('line', (line) => {
  const { method } = JSON.parse(line)
  if (method.startsWith('activity.')) appendFileSync(${JSON.stringify(log)}, method + '\\n')
  core.stdin.write(line + '\\n')
}).on('close', () => core.stdin.end())
core.on('exit', (code) => process.exit(code ?? 1))
`
