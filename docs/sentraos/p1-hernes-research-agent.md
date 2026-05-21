# SentraOS P1 Hernes Research Agent

The SentraOS Hernes research agent is implemented as a **managed Task Flow profile** over OpenClaw’s existing task runtime. It does not introduce a replacement scheduler, task ledger, agent runner, approval path, or cancellation system. Instead, the profile creates a native managed flow, launches child research steps through `runTaskInFlow`, records progress through the native task-run progress API, and delegates cancellation to the existing Task Flow cancellation path.

## Configuration Surface

The profile is disabled by default through the existing `agents.defaults.experimental` configuration object.

```ts
{
  agents: {
    defaults: {
      experimental: {
        sentraOsHernesResearch: {
          enabled: true,
          defaultRuntime: "acp"
        }
      }
    }
  }
}
```

When `enabled` is omitted or `false`, Hernes flow creation fails fast with an explicit configuration error. This keeps existing OpenClaw task behavior unchanged until an operator intentionally enables the research profile.

## Native Runtime Behavior

| Behavior               | Hernes Implementation                                                      | OpenClaw System Preserved                                                       |
| ---------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Flow ownership         | Creates managed flows with controller ID `sentraos/hernes-research`.       | Existing Task Flow registry and flow inspection.                                |
| Child execution        | Starts research steps through `runTaskInFlow`.                             | Existing task records, runtime ownership, session linkage, and delivery policy. |
| Progress summaries     | Formats and records progress through `recordTaskRunProgressByRunId`.       | Native task progress and CLI-visible summaries.                                 |
| Waiting and resume     | Delegates blocked and resumed states to `setFlowWaiting` and `resumeFlow`. | Existing Task Flow revision and optimistic-update semantics.                    |
| Completion and failure | Finalizes child task runs before finishing or failing the flow.            | Existing terminal task status and terminal summary semantics.                   |
| Cancellation           | Calls `cancelFlowById` with the caller’s OpenClaw configuration.           | Existing cancellation propagation, task finalization, and flow terminal state.  |

## Preservation Rules

The Hernes profile declares the same preservation spine required for SentraOS accelerator imports: runtime preservation, task-ledger preservation, subagent-control preservation, channel-delivery preservation, approval-boundary preservation, secret-boundary preservation, and plugin-boundary preservation. These rules are exposed as `HERNES_RESEARCH_REQUIRED_PRESERVATION_RULE_IDS` so future registry or acceptance checks can assert that the profile remains subordinate to OpenClaw’s production controls.

## Implementation Files

| File                                        | Purpose                                                                                                                                                                                      |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/config/types.agent-defaults.ts`        | Adds `experimental.sentraOsHernesResearch`, including the disabled-by-default `enabled` flag and optional `defaultRuntime`.                                                                  |
| `src/sentraos/hernes-research-agent.ts`     | Provides the managed flow profile, native child-step wrapper, progress wrapper, wait/resume/finalize helpers, and cancellation delegation.                                                   |
| `src/sentraos/accelerator-registry.test.ts` | Adds focused coverage for disabled defaults, feature-flag resolution, managed flow creation, child task creation, progress summaries, terminal flow lifecycle, and cancellation propagation. |
| `docs/sentraos/p1-hernes-research-agent.md` | Documents the operator-facing behavior and OpenClaw preservation boundaries for SO-P1-002.                                                                                                   |

## Validation

The focused SentraOS validation command exited successfully:

```bash
node scripts/run-vitest.mjs run --config test/vitest/vitest.unit.config.ts src/sentraos/accelerator-registry.test.ts --reporter verbose
```

A broader optimized core type-check command was also attempted. It currently exits with unrelated pre-existing TypeScript declaration and implicit-any errors in websocket, gateway, markdown, realtime-transcription, and UI files outside the Hernes and SentraOS P1 changes. No Hernes-specific diagnostics were reported in that broader output.
