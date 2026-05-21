# SO-P1-006 Agentic Video Evaluation Adapter

## Status

**Complete.** SO-P1-006 adds a preservation-first, disabled-by-default SentraOS adapter for evaluating ViMax-style agentic video generation as an optional extension boundary. The adapter is intentionally implemented as a **metadata-only compatibility and policy-evaluation layer**, not as a media provider, video renderer, asset store, or replacement for OpenClaw’s core runtime, task ledger, approval gates, plugin system, or resource controls.

## Implementation Summary

The implementation lives in `src/sentraos/agentic-video-evaluation-adapter.ts` and exposes a native managed TaskFlow lifecycle for agentic video evaluation runs. Operators can create an evaluation profile, start a managed run, record sanitized storyboard plans, classify policy and resource risk, record boundary checks, collect benchmark metadata, finish or fail the run, and cancel through OpenClaw’s existing flow cancellation path.

The adapter is guarded by `agents.defaults.experimental.sentraOsAgenticVideoEvaluation` and remains disabled by default. Its runtime labels are `fixture`, `metadata-only`, and `vimax-compatible`, allowing OpenClaw to evaluate ViMax-style planning semantics without loading media generation providers into the core runtime.

| Concern           | SO-P1-006 Behavior                                                                                                                                                                 |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime ownership | Uses OpenClaw-native managed TaskFlow records through `createManagedTaskFlow`; no parallel task ledger or media-specific job ledger is created.                                    |
| Feature gating    | Requires `agents.defaults.experimental.sentraOsAgenticVideoEvaluation.enabled === true` before evaluation runs can be created.                                                     |
| Provider boundary | Records provider execution as blocked by default and never loads provider pipelines from the SentraOS core adapter.                                                                |
| Privacy posture   | Persists sanitized prompt digests, term counts, asset metadata, policy decisions, boundary checks, and benchmark records; raw prompts and raw assets are not stored in flow state. |
| Security gates    | Remote media assets and policy-sensitive scenes require security review before any future provider execution path can be considered.                                               |
| Resource gates    | Storyboard scene count, estimated render time, and aggregate input-asset bytes are bounded by configuration.                                                                       |
| Approval boundary | Even when all provider gates are configured as passed, live provider execution remains non-executable and requires a separate explicit approval boundary.                          |
| Cancellation      | Delegates to `cancelFlowById` after verifying that the flow is managed by the agentic video evaluation adapter.                                                                    |

## Feature Flag

The new configuration field is part of the agent defaults experimental block:

```ts
agents.defaults.experimental.sentraOsAgenticVideoEvaluation?: {
  enabled?: boolean;
  defaultRuntime?: "fixture" | "metadata-only" | "vimax-compatible";
  allowProviderExecution?: boolean;
  maxStoryboardScenes?: number;
  maxEstimatedRenderSeconds?: number;
  maxInputAssetBytes?: number;
}
```

Default behavior is equivalent to:

| Field                       |      Default | Rationale                                                                                         |
| --------------------------- | -----------: | ------------------------------------------------------------------------------------------------- |
| `enabled`                   |      `false` | Prevents media-generation evaluation runs from being activated implicitly.                        |
| `defaultRuntime`            |    `fixture` | Keeps SO-P1-006 in deterministic evaluation mode until a production extension passes later gates. |
| `allowProviderExecution`    |      `false` | Preserves the media provider boundary and prevents accidental live provider calls.                |
| `maxStoryboardScenes`       |         `12` | Bounds storyboard complexity for fixture evaluation.                                              |
| `maxEstimatedRenderSeconds` |         `45` | Prevents resource-heavy render plans from being treated as safe metadata-only runs.               |
| `maxInputAssetBytes`        | `52,428,800` | Caps declared input-asset scope at fifty MiB for evaluation metadata.                             |

## Native TaskFlow State

An agentic video evaluation run records `AgenticVideoEvaluationRunState` in the TaskFlow `stateJson`. The state includes the policy version, runtime label, preservation rule IDs, privacy boundary, gate state, sanitized plans, policy evaluations, boundary checks, and benchmark records. It intentionally excludes raw prompts, raw media assets, provider responses, rendered media, and remote transfer metadata.

The required preservation rules are:

| Rule                               | Purpose                                                                                                     |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `preserve-agent-runtime`           | The adapter does not replace the OpenClaw agent runtime.                                                    |
| `preserve-task-ledger`             | All evaluation state remains visible through OpenClaw-native task-flow records.                             |
| `preserve-plugin-boundary`         | ViMax-style behavior is evaluated as an optional extension boundary rather than imported into core runtime. |
| `preserve-media-provider-boundary` | Provider execution remains blocked and no media provider pipeline is loaded by the adapter.                 |
| `preserve-approval-boundary`       | Live provider execution still requires a separate explicit approval gate even if evaluation gates pass.     |
| `preserve-secret-boundary`         | The adapter does not add credential handling or media-provider secret access.                               |
| `preserve-resource-budget`         | Storyboard, render-time, and asset-size limits are enforced before future execution can be considered.      |
| `preserve-local-data-boundary`     | Raw prompts and assets are excluded from persisted flow state.                                              |

## Operator Workflow

A safe evaluation flow follows this sequence:

1. Enable `agents.defaults.experimental.sentraOsAgenticVideoEvaluation.enabled` only in a controlled development or evaluation profile.
2. Create a managed agentic video evaluation run with an explicit `ownerKey`, `goal`, runtime label, and requester origin when applicable.
3. Record storyboard plans as evaluation fixtures. The adapter stores digests and metadata rather than raw prompts or asset contents.
4. Review the policy decision for each plan. Metadata-only plans may be evaluated, local reference assets remain simulated, remote assets require security review, policy-sensitive scenes require security review, and resource-heavy plans require resource review.
5. Record boundary checks documenting provider isolation, resource review, license posture, and security review outcomes.
6. Finish the flow when evaluation is complete, fail it with a blocked summary if a review gate fails, or cancel it through the existing OpenClaw cancellation path.

## Validation

Focused validation was added in `src/sentraos/agentic-video-evaluation-adapter.test.ts`. The tests cover disabled defaults, feature flag resolution, native managed TaskFlow creation, metadata-only privacy state, sanitized storyboard storage, benchmark recording, remote-asset review, policy-sensitive review, resource-budget review, provider approval gating, boundary check recording, finish and fail helpers, and cancellation delegation.

The focused SO-P1-006 Vitest file and the combined SentraOS focused suite both exited successfully. The touched-file formatting check passed. Touched-scope TypeScript validation did not report diagnostics for `agentic-video-evaluation-adapter.ts` or `agentic-video-evaluation-adapter.test.ts`; the broader repository type-check remains blocked by unrelated pre-existing diagnostics outside the SO-P1-006 touched scope, consistent with the current P1 validation baseline.
