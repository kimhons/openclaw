# SentraOS preservation adapters patch

This branch is an export carrier for the validated SentraOS preservation-adapter implementation. The patch was generated from the implementation work that completed SO-P1-005 and SO-P1-006 and is intended to be applied to the compatible OpenClaw implementation base recorded in the patch workflow.

## Contents

- `sentraos-preservation-adapters.patch` contains the scoped implementation patch.
- The exported implementation includes SentraOS preservation spine, accelerator boundary documentation, P1 adapter implementations, focused tests, operator docs, project tracking updates, and native SentraOS task-ledger sync updates.

## Apply workflow

From a compatible OpenClaw checkout, run:

```bash
git checkout -b sentraos-preservation-adapters
curl -L https://raw.githubusercontent.com/kimhons/openclaw/sentraos-preservation-adapters-apply/sentraos-preservation-adapters.patch -o /tmp/sentraos-preservation-adapters.patch
git apply --check /tmp/sentraos-preservation-adapters.patch
git apply /tmp/sentraos-preservation-adapters.patch
pnpm exec oxfmt --check \
  src/config/types.agent-defaults.ts \
  src/sentraos/*.ts \
  scripts/load-sentraos-implementation-tasks.ts \
  scripts/sync-sentraos-task-statuses.ts
node scripts/run-vitest.mjs src/sentraos/repository-knowledge-graph-adapter.test.ts src/sentraos/agentic-video-evaluation-adapter.test.ts
```

If the target branch has diverged substantially, apply the patch from the original compatible base first, then rebase or manually port the SentraOS-specific files into the current tree. The fork `main` branch currently lacks the SentraOS task infrastructure and an older `src/agents/agent-command.ts` integration point used by the implementation branch, so a direct `git apply` to this branch is expected to require porting.

## Validation already performed before export

Focused SO-P1-005 and SO-P1-006 Vitest suites passed. Combined SentraOS focused suites passed. Touched-file formatting checks passed. Touched-scope TypeScript grep checks showed no diagnostics for the SentraOS files, while broad repository TypeScript checks still reported unrelated pre-existing diagnostics outside the touched scope.
