// Fails unless a packaged SpaceVibe has Electron's switches as app/electron-builder.yml sets them, read from its binary.
//
//   node scripts/check-fuses.mjs <SpaceVibe.app, or the executable of a Linux build>
import { createRequire } from 'node:module'

const { FuseV1Options, getCurrentFuseWire } = createRequire(new URL('../app/package.json', import.meta.url))('@electron/fuses')

const EXPECTED = {
  RunAsNode: false,
  EnableNodeOptionsEnvironmentVariable: false,
  EnableNodeCliInspectArguments: false,
  EnableEmbeddedAsarIntegrityValidation: true,
  OnlyLoadAppFromAsar: true,
  GrantFileProtocolExtraPrivileges: false,
  EnableCookieEncryption: false,
}

const app = process.argv[2]
if (!app) {
  console.error('usage: check-fuses.mjs <app>')
  process.exit(2)
}
const wire = await getCurrentFuseWire(app)
const wrong = Object.entries(EXPECTED).filter(([name, on]) => String.fromCharCode(wire[FuseV1Options[name]]) !== (on ? '1' : '0'))
for (const [name, on] of wrong) console.error(`Electron fuse ${name} must be ${on ? 'on' : 'off'} in ${app}`)
if (wrong.length > 0) process.exit(1)
console.log(`Electron fuses: ${Object.keys(EXPECTED).length} as expected`)
