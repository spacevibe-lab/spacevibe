# Release runbook

How a SpaceVibe version is built and published for macOS on Apple silicon. Nothing has shipped yet, and this path has not been run from end to end: signing, notarization and the first update need the owner's certificate. Only the owner ships (B9 in [AGENTS.md](../../AGENTS.md)). How installed copies update: [updates.md](../internals/updates.md). Decisions behind the identity: SV11 and SV14 in the [SV ledger](../specs/2026-11-07-core-port-and-spacevibe-identity-decisions.md).

## Before the first release

These are still open and are the owner's:

- A closed beta may go out while SpaceVibe reads two agents (owner, 2026-12-29). The first official release still waits until it reads five (EP3 in the [equipment pages spec](../specs/2026-12-22-equipment-pages.md)).
- The site is live and offers no download yet; changing it needs the owner's word [deploy gates](../specs/2026-12-28-landing-from-scratch.md#deploy-gates).
- The site says "The app makes no network requests" ([`page.tsx`](../../site/app/page.tsx)). That stops being true with the first release, so change it in the same go.
- What an installed copy of the earlier SpaceVibe app does with the release, tried on a Mac ([below](#old-copies-of-another-app)): by its code, nothing.
- One update on a Mac, from one signed version to the next ([below](#test-an-update)).

## Set up once

An Apple Developer Program membership is needed for all of it. The build signs as `Developer ID Application: VAN BINH TRAN (DJDD3T8LH7)`.

1. **Certificate.** In Keychain Access on the Mac that has it, export "Developer ID Application" with its private key as a `.p12` with a password. If no Mac has the private key any more, the Account Holder makes a new certificate at developer.apple.com under Certificates.
2. **Notarization key.** In App Store Connect, Users and Access, Integrations, make a **team** key with the Developer role. The `.p8` file can be downloaded once. The page also shows the key id and the issuer id.
3. **Environment.** In the repository's Settings, Environments, make `release`, limit its deployment branches to `main`, and add yourself as a required reviewer if you want a second click before each build. Do this before adding secrets: without the limit a workflow on any branch can read them.
4. **Secrets**, in that environment:

| Secret | Value |
| --- | --- |
| `MACOS_CERTIFICATE_P12` | `base64 -i certificate.p12`, the whole output |
| `MACOS_CERTIFICATE_PASSWORD` | the password of the `.p12` |
| `APPLE_API_KEY_P8` | the text of the `.p8` file, as it is |
| `APPLE_API_KEY_ID` | the key id |
| `APPLE_API_ISSUER` | the issuer id |

## Make a release

1. Raise `version` in [`app/package.json`](../../app/package.json) (and the lockfile, with `npm install --package-lock-only` in `app/`), three numbers only, and merge that to `main`.
2. Run `scripts/test.sh` on that commit on a Mac. The workflow does not run it.
3. In the Actions tab, open `release`, choose Run workflow on `main`, type the version, and tick "draft". Without the tick you get only the files on the run's page, kept for 7 days, which anyone signed in to GitHub can download.
4. Open the draft under Releases and download its DMG. On a Mac that has never run SpaceVibe, open it, drag SpaceVibe to Applications and start it. macOS must not warn about an unknown developer.
5. Edit the notes, then publish the draft **as the latest release, not as a pre-release**. This creates the tag, and from then on installed copies offer the version. GitHub's "latest" must always be a release with a SpaceVibe feed, or every check fails.

The release holds the DMG people download, and the ZIP and `spacevibe-mac-arm64.json` that installed copies read. Keep the file names: the feed holds the address of the ZIP.

**On a Mac instead of the workflow:** `scripts/build-app.sh --release` with the certificate in the login keychain and `APPLE_KEYCHAIN_PROFILE` set to a profile made with `xcrun notarytool store-credentials`. The files are in `build/electron/`; `gh release create v<version> --draft --target <the commit you built>` with the DMG, the ZIP and the JSON makes the same draft.

## Test an update

A copy updates only to a release GitHub calls latest, so the first real test is the second release: install the first from its DMG, publish the second, choose "Check for Updates…" in the SpaceVibe menu, and follow it to the restart. The About window must then show the new version, and macOS must not ask again for access to Documents or Desktop.

## When a release is bad

Publish a higher version with the fix; copies never go back to a lower one. To stop the offer until then, delete the bad release: GitHub's "latest" falls back to the one before. Before the second SpaceVibe release that is `v0.1.0`, which has no feed, so checks then fail until the fix is out.

## Load-bearing

- **Bundle id and team** (B3): `appId` `dev.spacevibe.winch` and the Developer ID team key macOS folder consent, and an update signed by another team is refused.
- **The repository's name and that it is public**: installed copies read its releases.
- `v0.1.0` copies (bundle id `dev.spacevibe.reins`) are not updated to SpaceVibe (SV11); that release stays, marked deprecated (SV14).

## Old copies of another app

Until 2026-12-28 `spacevibe-lab/spacevibe` was the repository of another app named SpaceVibe (bundle id `dev.spacevibe.app`, last release `v0.1.6`), now `spacevibe-lab/spacevibe-workspace`. Its installed copies still read the releases here, with `electron-updater`.

- **They are not offered this app, as long as no release here holds a `.yml` file.** Stable copies ask the latest release for `spacevibe-mac.yml` and beta copies for `beta-mac.yml`, then `latest-mac.yml` (`spacevibe.yml` and the like on Windows and Linux). The file is missing, so their check fails and nothing is downloaded, which is what already happens with `v0.1.0`. With one of those files they would offer this app, because 0.2.0 is higher than 0.1.6. electron-builder writes `latest-mac.yml` when it publishes, so `publish: null` in [`electron-builder.yml`](../../app/electron-builder.yml) stays.
- Read from that app's code and run against electron-updater 6.8.3's own GitHub provider with made-up answers, not tried with an installed copy.
- **Both apps are `SpaceVibe.app`** and, on a Mac's usual disk, share `~/Library/Application Support/SpaceVibe` and `~/.spacevibe`. Dragging this app to Applications asks to replace the old one, and the two should not run at the same time.
