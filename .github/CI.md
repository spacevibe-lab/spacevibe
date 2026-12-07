# SpaceVibe CI Architecture

SpaceVibe uses independent parallel validation lanes (`static-fast`, `static-typecheck`, `unit`, `browser`, `build`, `windows_process`) aggregated by a single `quality` gate in `.github/workflows/ci.yml`.

While the repository runs in private development mode, top-level GitHub Actions workflows are configured for manual `workflow_dispatch` triggers to avoid consuming private macOS/Windows runner quotas on every push. Re-enable `pull_request` and `push` triggers in `.github/workflows/ci.yml` when opening the repository to public contributions.

## Contract tests

Run the CI contract and audit unit tests locally with:

```sh
node --test .github/scripts/ci-contracts.test.mjs .github/scripts/ci-audit.test.mjs
```
