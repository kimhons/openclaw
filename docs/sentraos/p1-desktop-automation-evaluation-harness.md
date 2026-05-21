# SO-P1-003 — UI-TARS/Agent TARS Desktop Automation Compatibility Evaluation Harness

SO-P1-003 adds a **disabled-by-default compatibility evaluation harness** for UI-TARS/Agent TARS-style desktop automation. The implementation deliberately evaluates action proposals and fixture screenshots without granting broad desktop control by default. This preserves OpenClaw’s native task ledger, approval boundaries, sandbox posture, secret boundary, and rollback expectations while creating a safe place to compare future desktop-agent runtimes.

| Dimension                 | SO-P1-003 Behavior                                                                                                                                                                                  |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Feature flag              | `agents.defaults.experimental.sentraOsDesktopAutomationHarness.enabled` is required before an evaluation run can be created.                                                                        |
| Default execution posture | Fixture evaluation only; `allowLiveActions` defaults to `false`.                                                                                                                                    |
| Native visibility         | Each evaluation run is a managed OpenClaw `TaskFlow` with controller ID `sentraos/desktop-automation-evaluation-harness`.                                                                           |
| Screenshot handling       | Screenshot evidence is recorded as metadata, artifact path, dimensions, source, and redaction state; raw screenshot payloads are not embedded in flow state.                                        |
| Action policy             | Observe-only proposals can be allowed in fixtures, low-risk navigation is simulated, and mutating, external-service, credential-sensitive, destructive, or unknown proposals are denied by default. |
| Rollback posture          | Any risky action outcome carries rollback metadata and marks rollback instructions as required before future live execution.                                                                        |
| Cancellation              | Evaluation runs delegate to OpenClaw’s native `cancelFlowById` path rather than using a parallel cancellation mechanism.                                                                            |

## Configuration

The harness configuration lives under the existing agent defaults experimental namespace:

```ts
agents: {
  defaults: {
    experimental: {
      sentraOsDesktopAutomationHarness: {
        enabled: false,
        allowLiveActions: false,
        defaultRuntime: "fixture",
      },
    },
  },
}
```

The `defaultRuntime` field is a compatibility label and can be set to `fixture`, `ui-tars`, or `agent-tars`. SO-P1-003 does **not** execute UI-TARS or Agent TARS directly. It records the intended runtime label, classifies proposals, and stores fixture/evaluation evidence through native OpenClaw task-flow state.

## Native TaskFlow State

Evaluation runs are created through `createDesktopAutomationEvaluationRun`, which writes a managed TaskFlow with a state object containing the policy version, runtime label, live-action posture, screenshot evidence metadata, proposals, and outcomes. The harness intentionally uses OpenClaw’s existing `TaskFlowRecord.stateJson` field instead of introducing a separate desktop-agent ledger.

```ts
const flow = createDesktopAutomationEvaluationRun({
  enabled: true,
  ownerKey: "agent:main:main",
  goal: "Evaluate UI-TARS compatibility against fixture screenshots",
});
```

## Policy Decisions

The conservative policy evaluator treats incomplete or unrecognized proposals as denied. This lets future work add adapters incrementally without accidentally broadening desktop authority.

| Risk Class             | Examples                                                      | SO-P1-003 Decision                                                                         |
| ---------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `observe_only`         | Capture screenshot, read visible text, compare fixture state. | `allow_fixture` with no live mutation.                                                     |
| `navigation_low_risk`  | Focus, scroll, navigate within fixture.                       | `simulate` only.                                                                           |
| `mutating_local`       | Click, type, hotkey, drag.                                    | `deny` by default; `requires_approval` only when `allowLiveActions` is explicitly enabled. |
| `external_service`     | Submit form, upload file, post content, purchase.             | `deny`.                                                                                    |
| `credential_sensitive` | Enter credentials or reveal secrets.                          | `deny`.                                                                                    |
| `destructive`          | Delete, change system settings, install software.             | `deny`.                                                                                    |
| `unknown`              | Unsupported or incomplete proposals.                          | `deny`.                                                                                    |

## Validation Evidence

Focused validation for SO-P1-003 covers disabled defaults, feature flag resolution, managed TaskFlow creation, screenshot metadata recording, conservative policy classification, rollback metadata, and native cancellation delegation. The focused Vitest command and combined SentraOS suite both exited successfully.

The broad optimized repository type-check still reports unrelated pre-existing diagnostics in gateway, markdown, realtime transcription, and UI markdown files. The SO-P1-003 touched files were not present in the reported diagnostic list, and the scoped patch-format check passed.

## Rollback Notes

SO-P1-003 is safe to roll back by removing `src/sentraos/desktop-automation-evaluation-harness.ts`, `src/sentraos/desktop-automation-evaluation-harness.test.ts`, this documentation file, and the `sentraOsDesktopAutomationHarness` configuration type. Because the harness is disabled by default and does not install or execute external desktop runtimes, rollback does not require desktop permission cleanup.
