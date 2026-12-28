#!/usr/bin/env bash
# Compares the speed of this working tree with another commit and fails when a step got slower (docs/operations/speed.md).
#
#   scripts/speed.sh [base]     base is any commit; origin/main when left out
#
# It builds the base in a temporary worktree and this tree in place, then runs both in turns on one large synthetic home
# under $TMPDIR, never on the real ~/.claude and ~/.codex (S-R1). On Linux run it under xvfb-run, as a normal user.
set -euo pipefail

cd "$(dirname "$0")/.."
HEAD_TREE="${PWD}"
BASE="$(git rev-parse --verify "${1:-origin/main}^{commit}")"

TMP="$(mktemp -d "${TMPDIR:-/tmp}/winch-speed-base.XXXXXX")"
BASE_TREE="${TMP}/tree"
cleanup() {
  git worktree remove --force "${BASE_TREE}" 2>/dev/null || true
  rm -rf "${TMP}"
}
trap cleanup EXIT
git worktree add --quiet --detach "${BASE_TREE}" "${BASE}"

for tree in "${BASE_TREE}" "${HEAD_TREE}"; do
  # Each tree gets its own packages: a shared folder makes Vite build a different bundle from the same source.
  # Packages older than the lockfile are those of another branch.
  [ "${tree}/app/node_modules/.package-lock.json" -nt "${tree}/app/package-lock.json" ] || (cd "${tree}/app" && npm ci --prefer-offline --no-audit --no-fund)
  "${tree}/scripts/build-core.sh" "${tree}/.build/winch-core/winch"
  # A fresh npm ci holds no Electron binary; the package fetches it here, before anything is timed.
  (cd "${tree}/app" && node node_modules/electron/install.js && npm run --silent build)
done

echo "==> $(git rev-parse --short "${BASE}") against this tree"
# Its synthetic home goes into the folder that the trap removes, also after Ctrl-C.
TMPDIR="${TMP}" node scripts/speed/compare.mjs "${BASE_TREE}" "${HEAD_TREE}"
