# The test app

`Winch Test` is a second, packaged copy of Winch for trying by hand what happens once: a first launch and the macOS permission questions. [`scripts/test-app.sh`](../../scripts/test-app.sh) builds it, puts it back to the start and removes it. It works beside an installed Winch.

```bash
scripts/test-app.sh
```

With no argument it shows a menu. Each line is also an argument:

| Choice | Argument | What happens |
| --- | --- | --- |
| 1 | `first-launch` | Deletes the test data and permissions, then opens as on a Mac with no agent |
| 2 | `with-agents` | The same start, with synthetic Claude Code and Codex data |
| 3 | `ask-permission` | Like 2, plus a project in `~/Documents`, so that macOS asks for that folder |
| 4 | `revoke` | Takes back every macOS permission of the test app, keeps its data, opens it again |
| 5 | `open` | Opens it again and changes nothing |
| 6 | `build` | Builds it again from the current code. The first command builds it when it is missing |
| 7 | `remove` | Deletes the app, its data, its permissions and the project in `~/Documents` |

A command says so when the app was built from other code than the checkout has now.

## What keeps it apart

- **Its own bundle id**, `dev.spacevibe.winch.test`. macOS keys permissions on it, and `tccutil reset` is only ever called with it, so the permissions of the installed Winch stay (B3).
- **Its own home.** App, data and Electron's files are in `/Users/Shared/winch-test-app`. The build has its own entry point that sets the environment before the app starts, so opening it from the Dock is as safe as from the script. `SPACEVIBE_TEST=1` is in that environment: the core refuses the real `~/.claude` and `~/.codex`, sees no real process, and Clean uses a stand-in for the Trash (S-R1).
- **Little in the real home.** macOS keeps a small preferences file for the bundle id in `~/Library`, and `ask-permission` writes `~/Documents/Winch Test Project`. `remove` deletes both; a project folder that holds anything else is left alone.

## Limits

- Winch has no onboarding yet: `first-launch` shows what a new user sees today.
- Winch asks macOS for nothing by itself. macOS asks when Winch reads a project in a protected folder such as Documents.
- Open at login is not a permission that `tccutil` resets: turn it off in Settings of the test app before `remove`.
- Without the Developer ID in the keychain the build is ad-hoc signed, and macOS asks again after each `build`.
