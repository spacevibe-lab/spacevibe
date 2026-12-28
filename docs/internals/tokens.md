# Token history and cost

How the core remembers the tokens Claude Code and Codex used and answers what they would cost at API rates. The Usage page draws the answer ([shell-data-flow.md](shell-data-flow.md)). The count of one log is Activity's fold ([usage.md](usage.md#rules-that-are-easy-to-get-wrong)); this page is about keeping it and asking it. Terms follow [GLOSSARY.md](../../GLOSSARY.md).

Code: [`core/internal/tokens`](../../core/internal/tokens): [`ledger.go`](../../core/internal/tokens/ledger.go) (the file, how two reads of one log combine), [`scan.go`](../../core/internal/tokens/scan.go), [`ade.go`](../../core/internal/tokens/ade.go) (which app ran a reply), [`speed.go`](../../core/internal/tokens/speed.go) (the medians of an ADE) and [`query.go`](../../core/internal/tokens/query.go).

## Runtime path

1. The shell calls `tokens.scan` ([core-protocol.md](core-protocol.md)) after each finished log scan, whatever page is open, because the agents delete old logs. A second scan while one runs is a 409.
2. The scan lists the logs with `logs.Walk` and groups the files that are one log by `logKey`. A log whose stamp (size and mtime of its files), `FoldVersion` and `detailVersion` match the ledger is not read.
3. The others are read several at once (`readers`: half the processors, at most four), so the machine stays usable during a first read of every log. Each is folded whole by `activity.EachUsage`, which gives each addition with the id of the reply and the time of its record. They become one row a reply: time, model, counts, the client the log names, a hash of the id, and how long the reply took ([`timing.go`](../../core/internal/activity/timing.go)).
4. `publish` takes the write lock, reads the ledger again, combines what was read with it and writes the file once, atomically, mode 0600. A scan with nothing new writes nothing.
5. `tokens.query` reads the ledger, takes every reply once, keeps those whose local day is in the period, and adds them up by day, project, model and ADE. An ADE row also has the speed of each agent in it. The logs Clean moved that the ledger does not know come from `<data>/usage-archive.json`.

The logs are those under Claude Code's `projects/`, Codex's `sessions/` and Codex's `archived_sessions/`, where Codex moves a session its owner archives.

## Rules that are easy to get wrong

- **The ledger is not a cache.** `<data>/token-ledger.json` is the only copy of what deleted logs held. A log that is gone, or cannot be read to the end, keeps its entry. A ledger that cannot be read, or holds a value no scan writes, answers 409 for the scan and the query and is never replaced. Do not add a rebuild.
- **A new read adds, it never replaces.** `combine` keeps every reply that the old entry or the new read holds. The length of a log proves nothing: a log can be cut and grow past its old length. The one exception is a read by a newer `FoldVersion`, which replaces the entry of a log that is still there and was read whole; bump it whenever the fold changes what a log yields. Known gap, to settle before the first bump: while one copy of a log stays unreadable, its older entry is kept as it is, so new uses of the good copy wait too.
- **The read for tokens skips lines the whole fold parses.** `EachUsage` and `LogTokens` set `tokensOnly`: once a Claude log has named its folder, only `assistant` and `worktree-state` lines are parsed, and of a Codex log only `session_meta`, `turn_context` and `token_count`. A change to what the fold takes tokens, the model or the folder from must reach that filter too; `TestTokensOnlyAgreesWithTheWholeFold` compares the two reads. Both give the same entries, so it needed no new `FoldVersion`.
- **An ADE is told by two signs only.** First the client a log names: `entrypoint` of the record in Claude Code, `originator` of the first `session_meta` in Codex. T3 Code, Synara and the desktop apps set it to their own name. Then, only when that says no more than a command line or an SDK, the folder under the home folder where an app keeps its worktrees (`adeFolders`). A hook command that names an app is no sign: it stands in the logs of every other app too. Nor is Codex's `source`, which is `vscode` for T3 Code and Synara as well.
- **An ADE that only opens a terminal is Command line.** `claude` and `codex` write the same client in Ghostty, cmux or an ADE's own terminal, so outside a known worktree folder nobody can tell them apart. Never name one on a guess. A client Winch does not know is shown as its log writes it, with the key `log:<name>`.
- **The client belongs to a reply, not to a log,** because a Claude Code session can go on in another app; such a session counts in both ADE rows, so the sessions of the rows can sum to more than the total. The ledger keeps the client as logged and the name is given at query time, so a new line in `adeClients` also names old use. `adeFolders` is read at scan time, so a new folder there needs a new `detailVersion`. That version changes no count: a new read adds to the entry, and what only the ledger still holds stays Unknown and untimed.
- **Only the latency of Codex is a measurement.** Codex writes `time_to_first_token_ms` for each turn, so that is the first request of a turn only. Everything else is worked out from the times of log records, and the page marks it with "~":

  | Figure | Claude Code | Codex |
  | --- | --- | --- |
  | Latency | the last `user` record before the reply → the record of its first finished block, thinking included, because the log has no first token | `time_to_first_token_ms` |
  | Took (for the rate) | the same request → the last block of the reply | the last `token_count` or `task_started` → the last item the model wrote; not the next `token_count`, which waits for the tools |
  | Start | `startTime` of `cost-state` → the first record; unknown for a resumed session, whose process is younger than its log | the time in `session_meta` → the first `task_started` |

- **The rate holds the wait.** It is output tokens over the whole request, so it is lower than the streaming speed a provider quotes. Replies under 100 output tokens have none, because the wait is nearly all of their time.
- **A speed is a median, or null.** It needs 10 replies, or 5 sessions for the start; the count is always sent. A time that is negative, zero or too long to be an agent (10 minutes for a wait, an hour for a reply) is dropped.
- **Never rank ADEs or agents by these figures.** The two agents are not timed alike, and the model weighs more than the app, so `speeds` is per agent and has a figure for each model.
- **A reply counts once, by its id, in whatever logs it stands.** Claude Code copies replies into the log of a resumed session and of a compaction. The query gives such a reply to the first log by key, a session before its subagents, so the sum of the sessions can be smaller than what Activity shows for each. Of two reads of one reply the larger count wins, because a count only grows while a reply streams.
- **Codex gives a count no id.** It is known by its log and its time in ms. If a Codex log is cut at its head, a count can come back with another size or without its model, and then part of it counts twice. Codex is not known to cut its logs.
- **A fork is not saved while Codex may still be writing the parent's copy into it.** The uses whose owner is not sure yet are left out, and the next scan reads the log again.
- **A log is known by its session id, not by its path.** `logKey` is the path from the last part that ends in a UUID on, without the log suffix, so a compressed, moved or copied log is the same log. A path without a UUID is its own key and its own session, so two logs named `main.jsonl` stay apart.
- **Days are made at query time.** The rows hold UTC times. `timeZone` is a name, not an offset, because the offset changes with the date; the zone data is linked into the binary.
- **`without` leaves a CLI out of every member of the answer**, `since`, `undatedTokens` and `datedByStart` too. The shell sends the agents that are turned off; the ledger keeps their use, so it is back when they are on.
- **A record without a time is in no period.** Its tokens are counted in `undatedTokens` and never dated by the file's mtime.
- **Tokens without a price are never $0.** `usd` is null when no token of a row has a price, else it covers the priced part and `unpricedTokens` says what it leaves out. Prices are today's table applied to the whole history.
- **A log Clean moved before any scan has no times.** The archive keeps its tokens per model and the UTC day it began, so it counts whole on that day, with no project, and `datedByStart` says how many there are. Once the ledger knows a log, its archive record is ignored, also when the log had grown since the last scan. The record names no replies, so one that was also copied into a log the ledger holds counts in both.
- **The days before `since` are unknown, not empty.** The page shows no figure when there is no history at all, and says "Not known" for those days.
- **The project is resolved when a log is first read.** `activity.ProjectFolder` needs the worktree on disk, and a worktree is often gone later, so a known folder stays. Only a log that names the folder its worktree came from corrects a folder that was found without that name. A Codex worktree that was gone at the first read has a name and no folder, so it is a row of its own.
- **One count above 10^12 makes a log unreadable.** Else one broken log could make a sum that JSON cannot hold and stop the history of all the others.
- **An unreadable file is counted in `unreadable`, an unreadable folder is not:** `logs.Walk` passes over it, as in the log scan ([usage.md](usage.md)). One broken copy of a log does not hide a good one.
- **The ledger holds no log text (S-R3):** counts, times, model names, client names (at most 64 printable bytes), hashed reply ids, durations, session ids and project folders.

## Cost of a first read

Measured on 2026-12-25 with 2 GB of made-up logs (1,610 files, in the file cache) on a Linux machine with 4 processors: `tokens.scan` took 35.5 s before the reads ran side by side and skipped lines, and 5.5 s after, with the same ledger; `usage.scan` takes about 6 to 7 s. Most of the time had gone into parsing tool results and masking commands, which the history does not keep. A scan with no changed log only compares stamps.

## Verification

`cd core && SPACEVIBE_TEST=1 go test -count=1 ./internal/tokens`. The contract case `tokens_scan_then_query` drives both methods over the wire, and `cd app && npx playwright test usage` the page on a synthetic home.
