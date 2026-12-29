# The speed check

The [`speed` workflow](../../.github/workflows/speed.yml) runs on every pull request that touches `core/`, `app/` or the check
itself. It is red when a step of SpaceVibe got slower than on the branch the pull request merges into. The same check runs by hand:

```sh
scripts/speed.sh [base]     # base is any commit, origin/main when left out
```

On Linux: `xvfb-run -a -s "-screen 0 1920x1400x24" scripts/speed.sh`, as a normal user. Nothing else should keep the machine busy.

## What it does

1. [`speed.sh`](../../scripts/speed.sh) builds the base commit in a temporary worktree and the working tree in place.
2. [`heavy-home.mjs`](../../scripts/speed/heavy-home.mjs) writes one synthetic home of a heavy user: hundreds of list items and about a
   thousand logs. Neither the real `~/.claude` nor `~/.codex` is read (S-R1).
3. [`compare.mjs`](../../scripts/speed/compare.mjs) runs the two versions in turns on that home, and prints one table, which is also the
   summary of the workflow run.

- **Core steps** are the time from a request to its answer, for the first scans (no cache) and the later ones.
- **Page steps** are the time the page's main thread was busy: opening each page, five arrow keys and four letters in the filter on
  Skills, Hooks and Rules. Waiting for the core is not in them.

There is no fixed limit in seconds, because a GitHub runner is not equally fast every day. Both versions run on the same machine
minutes apart, and each step counts its fastest run, because other work on the machine can only add time.

A step is **slower** when its fastest run takes over 25% longer, by more than 5 ms, and its median run is longer too. Then
the check measures more rounds before it says so. The limits are constants at the top of `compare.mjs`.

## When it is red

- **A step is `SLOWER`.** Find out why. If the extra time is the price of something the owner wants, say so in the pull request with the
  numbers; the owner decides to merge anyway. Do not raise the limits to make one pull request pass.
- **A step is `not measured`.** It failed at least once with this change, and the log says how. Either the page or the method is broken, or it changed on
  purpose, and then the same pull request updates the step in `compare.mjs`.
- **A new page or method** gets its step in `compare.mjs`. It shows as `new` until the base has it too.

## What it does not see

- A slowdown under 25% or under 5 ms passes, so several small ones can add up. The table shows them. For a step of 15 ms the 5 ms are
  a third.
- Memory, the size of the app, how long the app takes to start, and anything only macOS does: the runner is Linux.
- A page that shows its rows before their data has come: the check waits only for the `Reading …` and `Measuring …` notes to go.
- Behavior on homes much larger than the synthetic one.
