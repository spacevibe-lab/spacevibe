#!/usr/bin/env bash
# Builds and signs the Electron app `SpaceVibe.app` (EL-R7) into build/electron/mac-<arch>/.
#
#   scripts/build-app.sh                 development build: Developer ID when present, else ad-hoc
#   scripts/build-app.sh --distribution  local test of the DMG: Developer ID required, not notarized, no update source
#   scripts/build-app.sh --release       what people download: notarized and stapled app and DMG, the ZIP and
#                                        the feed that installed copies update from. Publishes nothing.
#
# Signing: the Developer ID identity is used when it is in the keychain (override the name with
# SPACEVIBE_SIGNING_IDENTITY). Without it a development build is ad-hoc signed, which runs fine but makes macOS ask
# again for folder access (Documents, Desktop) after each rebuild.
#
# Notarizing (--release) takes one of:
#   APPLE_KEYCHAIN_PROFILE                              a profile from `xcrun notarytool store-credentials`
#   APPLE_API_KEY, APPLE_API_KEY_ID, APPLE_API_ISSUER   an App Store Connect team key; APPLE_API_KEY is the .p8's path
set -euo pipefail

cd "$(dirname "$0")/.."

MODE=development
case "${1:-}" in
  "") ;;
  --distribution) MODE=distribution ;;
  --release) MODE=release ;;
  --help) echo "Usage: scripts/build-app.sh [--distribution | --release]"; exit 0 ;;
  *) echo "Unknown build option: $1" >&2; exit 2 ;;
esac
if [[ $# -gt 1 ]]; then echo "Too many build arguments" >&2; exit 2; fi

SIGNING_IDENTITY="${SPACEVIBE_SIGNING_IDENTITY:-Developer ID Application: VAN BINH TRAN (DJDD3T8LH7)}"
RELEASES=https://github.com/spacevibe-lab/spacevibe/releases # installed copies keep reading this (B9)
FEED=spacevibe-mac-arm64.json
VERSION="$(node -p 'require("./app/package.json").version')"

# Both stop here, before minutes of building.
NOTARY=()
if [[ "${MODE}" == release ]]; then
  if [[ -n "${APPLE_KEYCHAIN_PROFILE:-}" ]]; then
    NOTARY=(--keychain-profile "${APPLE_KEYCHAIN_PROFILE}")
    unset APPLE_API_KEY APPLE_API_KEY_ID APPLE_API_ISSUER
  elif [[ -n "${APPLE_API_KEY:-}" && -n "${APPLE_API_KEY_ID:-}" && -n "${APPLE_API_ISSUER:-}" ]]; then
    [[ -f "${APPLE_API_KEY}" ]] || { echo "APPLE_API_KEY is not the path of a file" >&2; exit 1; }
    NOTARY=(--key "${APPLE_API_KEY}" --key-id "${APPLE_API_KEY_ID}" --issuer "${APPLE_API_ISSUER}")
  else
    echo "A release build needs notarization credentials: see the top of scripts/build-app.sh" >&2; exit 1
  fi
  # electron-builder picks for the app by itself and looks at these first; the disk image must use the same credentials.
  unset APPLE_ID APPLE_APP_SPECIFIC_PASSWORD APPLE_TEAM_ID APPLE_KEYCHAIN
  if [[ -n "$(git status --porcelain)" ]]; then
    echo "A release build comes from one commit: commit or remove the changes first" >&2; exit 1
  fi
fi

[ -d app/node_modules ] || (cd app && npm ci)

# The core goes in as an extra resource (app/electron-builder.yml), stamped with the app's version.
scripts/build-core.sh .build/app-core/winch "${VERSION}"

# The app icon: the pictures are in the repository (scripts/render-icon.mjs draws them when the artwork changes).
echo "==> icon"
mkdir -p .build/app-icon
iconutil -c icns Resources/AppIcon.iconset -o .build/app-icon/AppIcon.icns

echo "==> electron-vite build"
(cd app && npm run --silent build)

TARGETS=(--mac dir)
OPTIONS=(-c.mac.notarize=false)
[[ "${MODE}" == distribution ]] && TARGETS=(--mac dir dmg)
if [[ "${MODE}" == release ]]; then
  TARGETS=(--mac dir dmg zip)
  # The feed's address goes into the app's package.json, where src/main/updater.ts reads it.
  OPTIONS=(-c.mac.notarize=true "-c.extraMetadata.updateFeed=${RELEASES}/latest/download/${FEED}")
fi
SIGN=()
if security find-identity -v -p codesigning | grep -qF "\"${SIGNING_IDENTITY}\""; then
  echo "==> signing with ${SIGNING_IDENTITY}"
  SIGN=(-c.mac.identity="${SIGNING_IDENTITY#Developer ID Application: }")
elif [[ "${MODE}" != development ]]; then
  echo "A ${MODE} build needs the Developer ID identity in the keychain: ${SIGNING_IDENTITY}" >&2
  exit 1
else
  echo "==> identity not found in the keychain: ad-hoc signature (folder consent will not survive a rebuild)"
  SIGN=(-c.mac.identity=-)
fi

echo "==> electron-builder ${TARGETS[*]}"
rm -rf build/electron
(cd app && CSC_IDENTITY_AUTO_DISCOVERY=false npx electron-builder "${TARGETS[@]}" "${SIGN[@]}" "${OPTIONS[@]}" --publish never)

APP_BUNDLE="$(ls -d build/electron/mac*/SpaceVibe.app | head -1)"
echo "==> verify ${APP_BUNDLE}"
codesign --verify --deep --strict --verbose=2 "${APP_BUNDLE}"
codesign -dv "${APP_BUNDLE}" 2>&1 | grep -E '^(Identifier|Authority|TeamIdentifier)=' | head -3
test -x "${APP_BUNDLE}/Contents/Resources/core/winch"
node scripts/check-fuses.mjs "${APP_BUNDLE}"
ls "${APP_BUNDLE}/Contents/Resources/Licenses"

if [[ "${MODE}" == release ]]; then
  DMG="build/electron/SpaceVibe-${VERSION}.dmg"
  echo "==> disk image: sign, notarize, staple"
  codesign --timestamp --sign "${SIGNING_IDENTITY}" "${DMG}"
  # notarytool exits 0 for a rejected file too, so the answer is read.
  xcrun notarytool submit "${DMG}" "${NOTARY[@]}" --wait --timeout 30m --output-format json | tee build/electron/notary-dmg.json
  [[ "$(plutil -extract status raw -o - build/electron/notary-dmg.json)" == Accepted ]] \
    || { echo "Apple did not accept the disk image" >&2; exit 1; }
  xcrun stapler staple "${DMG}"
  echo "==> verify the release"
  xcrun stapler validate "${APP_BUNDLE}"
  xcrun stapler validate "${DMG}"
  (cd app && node -e 'const { updateFeed } = JSON.parse(require("@electron/asar").extractFile(process.argv[1], "package.json"))
    if (updateFeed !== process.argv[2]) { console.error("The app has no update feed"); process.exit(1) }' \
    "../${APP_BUNDLE}/Contents/Resources/app.asar" "${RELEASES}/latest/download/${FEED}")
  spctl --assess --type execute --verbose=2 "${APP_BUNDLE}"
  spctl --assess --type open --context context:primary-signature --verbose=2 "${DMG}"
  node scripts/update-feed.mjs "build/electron/SpaceVibe-${VERSION}-arm64-mac.zip" "${VERSION}" "${RELEASES}/download/v${VERSION}" "build/electron/${FEED}"
fi
echo "==> built ${APP_BUNDLE}"
