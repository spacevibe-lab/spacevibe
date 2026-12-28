#!/usr/bin/env bash
# "Winch Test": a second, packaged copy of Winch for trying a first launch and the macOS permissions again and again.
# It has its own bundle id, so macOS keeps its permissions apart from the installed Winch, and its own synthetic home.
#
#   scripts/test-app.sh                 a menu of the commands below
#   scripts/test-app.sh first-launch    wipe, then open as on a Mac with no agent; macOS has granted nothing
#   scripts/test-app.sh with-agents     wipe, then open with synthetic Claude Code and Codex data
#   scripts/test-app.sh ask-permission  the same, plus a project in ~/Documents, so macOS asks for that folder
#   scripts/test-app.sh revoke          take back every macOS permission, keep the data, open again
#   scripts/test-app.sh open            open again, change nothing
#   scripts/test-app.sh build           build it again from the current code (the first command builds it when missing)
#   scripts/test-app.sh remove          delete the app, its data, its permissions and the project in ~/Documents
#
# The app carries its own environment, so opening it from the Dock or Finder is the same as from here, and SPACEVIBE_TEST=1
# makes the core refuse the real ~/.claude and ~/.codex (S-R1). Docs: docs/operations/test-app.md.
set -euo pipefail

cd "$(dirname "$0")/.."

NAME="Winch Test"
BUNDLE_ID="dev.spacevibe.winch.test" # never dev.spacevibe.winch: that is the installed app (B3)
# Outside the real home, which the core refuses under SPACEVIBE_TEST=1, and kept across restarts, unlike /tmp.
ROOT="/Users/Shared/winch-test-app"
MARKER="${ROOT}/.made-by-winch-test-app"
APP="${ROOT}/${NAME}.app"
TEST_HOME="${ROOT}/home"
PROCESSES="${ROOT}/processes.json"
CHROMIUM="${ROOT}/chromium" # Electron's own files, else in ~/Library/Application Support
BUILT_FROM="${ROOT}/built-from"
LSREGISTER="/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister"

[ "$(uname)" = Darwin ] || { echo "Winch Test needs macOS." >&2; exit 1; }
REAL_HOME="$(node -e 'process.stdout.write(require("os").userInfo().homedir)')"
[ -d "${REAL_HOME}/Library" ] || { echo "Cannot find the home folder." >&2; exit 1; }
PROJECT="${REAL_HOME}/Documents/Winch Test Project"
PROJECT_RULES='{ "permissions": { "allow": ["Bash(echo winch-test-project:*)"] } }'

# Everything under ROOT gets deleted, so it must be a real folder that this script made.
own_root() {
  if [ -L "${ROOT}" ] || { [ -e "${ROOT}" ] && { [ ! -O "${ROOT}" ] || [ ! -f "${MARKER}" ]; }; }; then
    echo "Refusing: ${ROOT} was not made by this script. Move it away first." >&2
    exit 1
  fi
}

# The commit, and a fingerprint of the edits on top of it, so that two different edits never look the same.
code_version() {
  local paths=(app core Resources scripts/test-app.sh) edits=""
  if [ -n "$(git status --porcelain -- "${paths[@]}")" ]; then
    edits=" plus edits $({ git diff HEAD -- "${paths[@]}"; git ls-files -z -o --exclude-standard -- "${paths[@]}" | xargs -0 shasum; } | shasum | cut -c1-8)"
  fi
  echo "$(git rev-parse --short HEAD)${edits}"
}

running() { pgrep -U "$(id -u)" -f "^${APP}/Contents/MacOS/" >/dev/null; }

quit_app() {
  running || return 0
  pkill -U "$(id -u)" -f "^${APP}/Contents/MacOS/" || true
  for _ in $(seq 50); do running || return 0; sleep 0.2; done
  echo "${NAME} did not quit. Quit it by hand, then try again." >&2
  exit 1
}

build() {
  [ -d app/node_modules ] || (cd app && npm ci)
  local work="${PWD}/.build/test-app"
  mkdir -p "${work}" .build/app-icon
  scripts/build-core.sh .build/app-core/winch "$(node -p 'require("./app/package.json").version')"
  rm -rf "${work}/AppIcon.iconset" "${work}/out"
  swift scripts/build-icon.swift Resources/AppIcon.svg "${work}/AppIcon.iconset"
  iconutil -c icns "${work}/AppIcon.iconset" -o .build/app-icon/AppIcon.icns
  (cd app && npm run --silent build)

  # macOS ties a permission to the signature: with the Developer ID it survives a rebuild, ad-hoc it does not.
  local identity="${SPACEVIBE_SIGNING_IDENTITY:-Developer ID Application: VAN BINH TRAN (DJDD3T8LH7)}" sign="-"
  if security find-identity -v -p codesigning | grep -qF "\"${identity}\""; then sign="${identity#Developer ID Application: }"; fi

  # An entry point that only this build has: it points the app at the synthetic home, then starts the real one. An
  # LSEnvironment in Info.plist cannot do it, because macOS puts the account's own HOME back.
  mkdir -p "${work}/entry"
  TEST_HOME="${TEST_HOME}" PROCESSES="${PROCESSES}" CHROMIUM="${CHROMIUM}" node -e '
    const e = process.env, h = e.TEST_HOME
    const env = { HOME: h, CLAUDE_CONFIG_DIR: `${h}/.claude`, CODEX_HOME: `${h}/.codex`, SPACEVIBE_HOME: `${h}/.spacevibe`,
      SPACEVIBE_TEST: "1", SPACEVIBE_PROC_FIXTURE: e.PROCESSES }
    console.log(`Object.assign(process.env, ${JSON.stringify(env)})
require("electron").app.setPath("userData", ${JSON.stringify(e.CHROMIUM)})
require("./out/main/index.js")`)' >"${work}/entry/test-entry.js"

  NAME="${NAME}" BUNDLE_ID="${BUNDLE_ID}" SIGN="${sign}" WORK="${work}" BASE="${PWD}/app/electron-builder.yml" node -e '
    const e = process.env
    console.log(JSON.stringify({
      extends: e.BASE, appId: e.BUNDLE_ID, productName: e.NAME, directories: { output: `${e.WORK}/out` },
      files: [{ from: `${e.WORK}/entry`, to: "." }],
      extraMetadata: { name: "winch-test", productName: e.NAME, main: "./test-entry.js" },
      mac: { identity: e.SIGN, notarize: false },
    }, null, 2))' >"${work}/builder.json"
  (cd app && CSC_IDENTITY_AUTO_DISCOVERY=false npx electron-builder --mac dir --config "${work}/builder.json" --publish never)

  local built plist
  built="$(ls -d "${work}"/out/mac*/"${NAME}.app" | head -1)"
  plist="${built}/Contents/Info.plist"
  codesign --verify --deep --strict "${built}"
  # The two facts that keep this app off the installed one and off the real config.
  [ "$(plutil -extract CFBundleIdentifier raw "${plist}")" = "${BUNDLE_ID}" ]
  grep -aqF '"main": "./test-entry.js"' "${built}/Contents/Resources/app.asar"

  quit_app
  mkdir -p "${ROOT}"
  chmod 700 "${ROOT}"
  touch "${MARKER}"
  # built-from is what says the app is whole: gone first, written last, so an interrupted build is built again.
  rm -rf "${BUILT_FROM}" "${APP}" "${ROOT:?}/incoming"
  ditto "${built}" "${ROOT}/incoming/${NAME}.app"
  mv "${ROOT}/incoming/${NAME}.app" "${APP}"
  rmdir "${ROOT}/incoming"
  "${LSREGISTER}" -u "${built}" 2>/dev/null || true
  rm -rf "${work}/out" # one copy only, so macOS never opens the other
  "${LSREGISTER}" -f "${APP}"
  code_version >"${BUILT_FROM}"
}

need_app() {
  [ -f "${BUILT_FROM}" ] && [ -d "${APP}" ] || { echo "==> building ${NAME}"; build; }
  local now; now="$(code_version)"
  [ "$(cat "${BUILT_FROM}")" = "${now}" ] || echo "Note: ${NAME} was built from $(cat "${BUILT_FROM}"), the code is now ${now}. Use 'build' to update it."
}

revoke() { tccutil reset All "${BUNDLE_ID}"; }

# Paths are written out in full: none of them can be the installed app's.
wipe_data() {
  rm -rf "${ROOT:?}/home" "${ROOT:?}/chromium" "${PROCESSES}"
  rm -rf "${REAL_HOME}/Library/Caches/dev.spacevibe.winch.test" \
    "${REAL_HOME}/Library/HTTPStorages/dev.spacevibe.winch.test" \
    "${REAL_HOME}/Library/Saved Application State/dev.spacevibe.winch.test.savedState"
  defaults delete "${BUNDLE_ID}" >/dev/null 2>&1 || true
  rm -f "${REAL_HOME}/Library/Preferences/dev.spacevibe.winch.test.plist"
}

# True only for the file that ask-permission writes, word for word.
project_is_ours() { [ ! -L "${PROJECT}" ] && [ ! -L "${PROJECT}/.claude" ] && [ "$(cat "${PROJECT}/.claude/settings.json" 2>/dev/null)" = "${PROJECT_RULES}" ]; }

# A folder that holds anything else stays.
remove_project() {
  if project_is_ours; then
    rm -f "${PROJECT}/.claude/settings.json" "${PROJECT}/.claude/.DS_Store" "${PROJECT}/.DS_Store" # Finder leaves the last two
    rmdir "${PROJECT}/.claude" "${PROJECT}" 2>/dev/null || true
  fi
  if [ -e "${PROJECT}" ]; then echo "Left alone, it holds something this script did not write: ${PROJECT}"; fi
}

# Asked before anything is wiped. A folder without a settings file is fine: only that one file is ever written or deleted.
need_project_free() {
  if [ -L "${PROJECT}" ] || [ -L "${PROJECT}/.claude" ] || { [ -e "${PROJECT}/.claude/settings.json" ] && ! project_is_ours; }; then
    echo "Refusing: ${PROJECT} holds settings this script did not write. Move it away first." >&2
    exit 1
  fi
}

fresh() { need_app; quit_app; remove_project; revoke; wipe_data; }

add_agents() {
  node scripts/fixture-home.mjs "${TEST_HOME}" >/dev/null
  mkdir -p "${TEST_HOME}/.local/bin"
  install -m 755 /dev/null "${TEST_HOME}/.local/bin/claude"
  install -m 755 /dev/null "${TEST_HOME}/.local/bin/codex"
  cp "${TEST_HOME}/.spacevibe/activity-proc.json" "${PROCESSES}"
}

# Winch asks macOS for nothing by itself. macOS asks when Winch reads a project in a protected folder, and Winch finds a
# project through the folder named in a session log.
add_documents_project() {
  mkdir -p "${PROJECT}/.claude" "${TEST_HOME}/.claude/projects/-documents-winch-test"
  echo "${PROJECT_RULES}" >"${PROJECT}/.claude/settings.json"
  PROJECT="${PROJECT}" node -e 'console.log(JSON.stringify({ type: "user", timestamp: new Date().toISOString(), cwd: process.env.PROJECT, message: { role: "user", content: "Synthetic request" } }))' \
    >"${TEST_HOME}/.claude/projects/-documents-winch-test/session-documents.jsonl"
}

open_app() {
  # A check with no window sets WINCH_HEADLESS=1.
  if [ "${WINCH_HEADLESS:-}" = 1 ]; then open -g --env WINCH_HEADLESS=1 "${APP}"; else open "${APP}"; fi
  echo "==> ${NAME} is open"
}

run() {
  own_root
  case "$1" in
    first-launch) fresh; mkdir -p "${TEST_HOME}"; echo '{}' >"${PROCESSES}"; open_app ;;
    with-agents) fresh; add_agents; open_app ;;
    ask-permission)
      need_project_free; fresh; add_agents; add_documents_project; open_app
      echo "macOS should ask whether ${NAME} may read Documents. After Allow, Rules can show 'Winch Test Project' and its one rule." ;;
    revoke) need_app; quit_app; revoke; open_app ;;
    open) need_app; open_app ;;
    build) build; echo "==> built from $(cat "${BUILT_FROM}")" ;;
    remove)
      quit_app
      remove_project
      # macOS resets permissions only for an app it knows, so this can fail when the app is already gone.
      if [ -d "${APP}" ]; then "${LSREGISTER}" -f "${APP}" || true; fi
      revoke || echo "Its permissions were not reset. Run 'build', then 'remove', to clear them." >&2
      "${LSREGISTER}" -u "${APP}" 2>/dev/null || true
      wipe_data
      rm -rf "${ROOT:?}"
      echo "==> ${NAME} is gone" ;;
    *) echo "usage: scripts/test-app.sh [first-launch | with-agents | ask-permission | revoke | open | build | remove]" >&2; exit 2 ;;
  esac
}

if [ $# -gt 0 ]; then run "$1"; exit 0; fi

# Each choice runs as its own process: "|| echo" on a function would switch off "set -e" inside it.
COMMANDS=(first-launch with-agents ask-permission revoke open build remove)
while true; do
  cat <<MENU

${NAME}
  1  First launch, no agent on the Mac
  2  First launch, with sample Claude Code and Codex data
  3  First launch, macOS asks for the Documents folder
  4  Take back all macOS permissions, keep the data
  5  Open again, change nothing
  6  Build again from the current code
  7  Remove everything
  q  Leave
MENU
  read -r -p "> " choice || exit 0
  case "${choice}" in
    [1-7]) scripts/test-app.sh "${COMMANDS[choice - 1]}" || echo "That did not work; see the lines above." ;;
    q) exit 0 ;;
    *) echo "Type a number from 1 to 7, or q." ;;
  esac
done
