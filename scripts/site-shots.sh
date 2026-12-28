#!/usr/bin/env bash
# Retakes the pictures of the app on the public page, on synthetic homes and with no window (S-R1, S-R2).
#
#   scripts/site-shots.sh [dir]     default: site/public/app
#
# Run it after a visible change of a page the site shows, then look at the pictures and at the built site.
set -euo pipefail

cd "$(dirname "$0")/.."
OUT="${1:-site/public/app}"
mkdir -p "${OUT}"
WINCH_SITE_SHOTS="$(cd "${OUT}" && pwd)"
export WINCH_SITE_SHOTS

[ -d app/node_modules ] || (cd app && npm ci)
export SPACEVIBE_TEST=1
export SPACEVIBE_CORE_BINARY="${PWD}/.build/winch-core/winch"
scripts/build-core.sh "${SPACEVIBE_CORE_BINARY}"
cd app
npm run --silent build
npx playwright test -c playwright.site.config.ts
