// The pictures of the app on the public page; run by scripts/site-shots.sh. Not part of the tests.
import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'test/site-shots',
  globalSetup: './test/install-electron.ts',
  timeout: 90_000,
  fullyParallel: true,
  workers: 4,
  reporter: [['list']],
})
