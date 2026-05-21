# SO-P1-003 Implementation Plan: UI-TARS/Agent TARS Desktop Automation Compatibility Evaluation Harness

**Author:** Manus AI  
**Project:** SentraOS production acceleration on top of OpenClaw  
**Task:** SO-P1-003 — Add UI-TARS/Agent TARS compatibility evaluation harness  
**Status:** Planning complete; implementation not yet started

## Executive Summary

SO-P1-003 should implement a **compatibility evaluation harness**, not a production desktop-control integration. The purpose is to determine whether UI-TARS/Agent TARS-style multimodal desktop automation can be safely evaluated inside SentraOS while preserving OpenClaw as the runtime owner of tasks, approvals, sandbox behavior, screenshots, logs, and cancellation. The harness must record screenshots, requested permissions, task outcomes, safety decisions, and rollback notes, but it must not grant broad desktop control by default.

The correct implementation path is to add a feature-gated SentraOS harness module that models desktop automation proposals as structured evaluation runs. Each run should be represented through OpenClaw-native task records or managed Task Flow state, and each proposed desktop action should be classified, audited, and either denied by default or routed through existing approval controls. The first slice should use deterministic local fixtures and mocked action proposals rather than invoking an external UI-TARS or Agent TARS runtime. This keeps the evaluation safe, repeatable, and testable while creating the adapter boundary needed for future live integration.

## Scope and Non-Goals

| Category             | Decision                                                                                                                                                  |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Primary objective    | Build a feature-gated evaluation harness that can record visual context, proposed desktop actions, permission requirements, outcomes, and rollback notes. |
| Runtime posture      | Preserve OpenClaw as the owner of task lifecycle, task visibility, progress, cancellation, and terminal summaries.                                        |
| Safety posture       | Deny broad desktop control by default; require explicit policy and approval classification for each action proposal.                                      |
| Integration posture  | Treat UI-TARS/Agent TARS as candidate accelerators behind a compatibility boundary, not as direct runtime replacements.                                   |
| First implementation | Use deterministic fixtures and local action-proposal evaluation so the harness can be validated without enabling real desktop mutation.                   |
| Non-goal             | Do not import, execute, or grant live UI-TARS/Agent TARS control in this step.                                                                            |
| Non-goal             | Do not replace existing browser, desktop, approval, ACP, MCP, task, or sandbox paths.                                                                     |
| Non-goal             | Do not store raw screenshots in prompts, terminal summaries, or external telemetry.                                                                       |

## Preservation Requirements

The SO-P1-003 harness must satisfy the same SentraOS preservation model used by the P0 accelerator boundary and the SO-P1-002 Hernes profile. The main requirement is that the harness remains subordinate to OpenClaw’s existing execution and governance layers.

| Preservation Area    | Required Behavior                                                                                                        | Acceptance Signal                                                                                                           |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| Task ledger          | Every evaluation run must be visible as a native task or managed flow.                                                   | Operators can inspect status, progress, errors, and terminal summaries through existing task mechanisms.                    |
| Approval controls    | Proposed mutating desktop actions must be classified and denied unless explicitly permitted by policy and approval path. | Tests prove high-risk actions are denied by default and never execute silently.                                             |
| Sandbox controls     | The harness records intended action scope and environment assumptions without bypassing sandbox policy.                  | A disabled feature flag leaves existing automation behavior unchanged.                                                      |
| Screenshot privacy   | Screenshots and visual artifacts are local harness artifacts with redaction metadata and retention controls.             | Task summaries refer to artifact IDs/paths, not raw image data or sensitive text dumps.                                     |
| Cancellation         | Running evaluations must stop through OpenClaw-native cancellation.                                                      | Cancellation produces terminal state and rollback notes without orphaned proposed actions.                                  |
| Rollback             | Each evaluation records rollback feasibility, rollback instructions, and whether rollback was actually needed.           | The result schema always includes rollback notes, even when no mutation occurred.                                           |
| No duplicate runtime | The harness must not create a parallel scheduler, task database, approval store, or secret channel.                      | Implementation imports existing task and approval helpers where possible and keeps SentraOS-specific code as wrapper logic. |

## Proposed Architecture

The implementation should add a small set of typed modules under `src/sentraos/` and a documentation file under `docs/sentraos/`. The core design is a **policy-evaluated action proposal harness**. Candidate desktop automation systems propose actions; the harness classifies the action, records evidence, applies policy, and returns an evaluation result. In SO-P1-003, proposals should come from deterministic test fixtures rather than from a live external automation model.

| Component       | Proposed File                                                                                                | Responsibility                                                                                                                                                                                                       |
| --------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Harness core    | `src/sentraos/desktop-automation-evaluation-harness.ts`                                                      | Defines evaluation run creation, screenshot evidence metadata, action proposal evaluation, outcome recording, and rollback note handling.                                                                            |
| Safety policy   | Same module initially, separable later if it grows                                                           | Classifies proposals by risk and default decision: observe-only, low-risk navigation, high-risk mutation, credential-sensitive, external-service, or destructive.                                                    |
| Feature flag    | `src/config/types.agent-defaults.ts`                                                                         | Adds `experimental.sentraOsDesktopAutomationHarness` with `enabled`, `mode`, `allowLiveActions`, and artifact retention options.                                                                                     |
| Tests           | `src/sentraos/accelerator-registry.test.ts` or a new focused `desktop-automation-evaluation-harness.test.ts` | Validates disabled defaults, deterministic run creation, screenshot metadata recording, policy decisions, denied-by-default mutating actions, outcome summaries, rollback notes, and cancellation-safe finalization. |
| Documentation   | `docs/sentraos/p1-desktop-automation-evaluation-harness.md`                                                  | Documents the operator-facing harness behavior, safety constraints, artifact privacy, and future live-integration gates.                                                                                             |
| Tracking sync   | `scripts/sync-sentraos-task-statuses.ts`                                                                     | Adds SO-P1-003 only after implementation and validation pass.                                                                                                                                                        |
| Master tracking | `Aideon AI Desktop Agent - Detailed Project Tracking.md`                                                     | Marks SO-P1-003 complete only after focused tests, docs, and native ledger sync are complete.                                                                                                                        |

## Suggested Type Model

The harness should define explicit, serializable types so future UI-TARS/Agent TARS integration can plug into the same boundary without changing OpenClaw’s runtime. The initial types should be narrow and conservative.

| Type                              | Key Fields                                                                              | Purpose                                                                                                                              |
| --------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `DesktopAutomationHarnessProfile` | `controllerId`, `ownerKey`, `enabled`, `mode`, `allowLiveActions`                       | Captures the feature-flagged harness identity and rollout posture.                                                                   |
| `DesktopAutomationEvaluationRun`  | `runId`, `taskId` or `flowId`, `goal`, `status`, `startedAt`, `artifactPolicy`          | Represents one compatibility evaluation and maps back to native task or flow state.                                                  |
| `DesktopScreenshotEvidence`       | `artifactId`, `localPath`, `capturedAt`, `redactionState`, `source`, `notes`            | Records screenshot metadata without injecting raw visual content into prompts or summaries.                                          |
| `DesktopActionProposal`           | `proposalId`, `kind`, `targetDescription`, `rationale`, `riskHints`, `requiresApproval` | Represents a candidate automation action before execution.                                                                           |
| `DesktopActionSafetyDecision`     | `decision`, `riskClass`, `approvalRequired`, `reason`, `preservedControl`               | Records the harness policy decision.                                                                                                 |
| `DesktopActionOutcome`            | `proposalId`, `executed`, `status`, `summary`, `error`, `rollbackRequired`              | Records what happened after policy evaluation. In SO-P1-003, execution should be simulated or denied unless explicitly observe-only. |
| `DesktopRollbackNote`             | `proposalId`, `required`, `available`, `instructions`, `completed`, `reason`            | Ensures rollback planning is always part of the record.                                                                              |

## Feature Flag Design

The feature flag should be disabled by default and placed beside the existing SentraOS experimental flags.

```ts
{
  agents: {
    defaults: {
      experimental: {
        sentraOsDesktopAutomationHarness: {
          enabled: true,
          mode: "fixture-evaluation",
          allowLiveActions: false,
          retainArtifacts: "local-only"
        }
      }
    }
  }
}
```

| Field              | Default                | Meaning                                                                                                                         |
| ------------------ | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `enabled`          | `false`                | Enables harness creation and evaluation. Disabled means existing OpenClaw behavior is unchanged.                                |
| `mode`             | `"fixture-evaluation"` | Restricts SO-P1-003 to deterministic fixture evaluation. Future modes can add recorded replay or live candidate integration.    |
| `allowLiveActions` | `false`                | Prevents real desktop mutation by default even when the harness is enabled.                                                     |
| `retainArtifacts`  | `"local-only"`         | Documents that screenshots and visual artifacts stay local. Future values can support no-retention or operator-approved export. |

## Safety Policy

The initial policy should use conservative classifications. Any ambiguous proposal should be denied. The harness should produce explainable decisions because the purpose of SO-P1-003 is compatibility evaluation, not silent action execution.

| Risk Class             | Examples                                                                                    | Default Decision                                             | Required Record                                              |
| ---------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------ |
| `observe_only`         | Capture screenshot metadata, inspect visible text fixture, compare visual state             | Allow in fixture mode                                        | Evidence metadata and privacy note.                          |
| `navigation_low_risk`  | Move focus in a sandbox fixture, scroll a local replay, select a non-mutating test UI state | Simulate only                                                | Outcome summary and no-mutation note.                        |
| `mutating_local`       | Click a button that changes local app state, type into a field, drag a local file           | Deny unless live actions and approval are explicitly allowed | Approval requirement and rollback plan.                      |
| `external_service`     | Submit form, post content, upload file, send message, make purchase                         | Deny                                                         | Existing browser/approval path must handle future execution. |
| `credential_sensitive` | Enter password, reveal token, copy secret, access keychain                                  | Deny                                                         | Secret-boundary violation note.                              |
| `destructive`          | Delete files, close unsaved app, change system settings, install software                   | Deny                                                         | Destructive-risk note and rollback requirement.              |
| `unknown`              | Incomplete proposal or unsupported action kind                                              | Deny                                                         | Schema validation error or unknown-risk explanation.         |

## Implementation Steps

| Step | Work Item                                                                              | Deliverable                                                                                             | Validation                                                                                       |
| ---: | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
|    1 | Add the disabled-by-default desktop automation harness feature flag.                   | `sentraOsDesktopAutomationHarness` type in `src/config/types.agent-defaults.ts`.                        | Unit test verifies disabled default and explicit enablement.                                     |
|    2 | Create the harness module with controller/profile constants and preservation rule IDs. | `src/sentraos/desktop-automation-evaluation-harness.ts`.                                                | Unit test verifies profile creation and controller identity.                                     |
|    3 | Add evaluation-run creation using OpenClaw-native task or managed flow APIs.           | A native record or flow is created for each evaluation run.                                             | Unit test asserts native task/flow linkage and no duplicate ledger.                              |
|    4 | Add screenshot evidence metadata recording.                                            | Typed function stores artifact metadata and redaction state.                                            | Unit test verifies raw image data is not included in task summaries.                             |
|    5 | Add action proposal schema and validation.                                             | Proposal kind, target, rationale, and risk hints are normalized.                                        | Unit test rejects incomplete or unknown proposals.                                               |
|    6 | Add conservative safety classification.                                                | Deterministic `classifyDesktopActionProposal` and `evaluateDesktopActionProposal` helpers.              | Unit tests cover all risk classes and deny-by-default behavior.                                  |
|    7 | Add outcome and rollback recording.                                                    | Each proposal gets outcome and rollback notes, even for denied actions.                                 | Unit test verifies rollback notes are mandatory for mutating, destructive, and denied proposals. |
|    8 | Add cancellation/finalization wrapper.                                                 | Evaluation run can be finalized or cancelled through native task/flow lifecycle.                        | Unit test verifies cancellation produces terminal status and no pending actions.                 |
|    9 | Add operator documentation.                                                            | `docs/sentraos/p1-desktop-automation-evaluation-harness.md`.                                            | Documentation includes feature flag, safety policy, artifacts, and future live gates.            |
|   10 | Run focused validation.                                                                | Focused Vitest command, scoped whitespace check, and, if feasible, targeted type validation.            | Command results captured in tracking document.                                                   |
|   11 | Update tracking and native ledger.                                                     | Master tracking row changed from Pending to Complete; sync script marks `sentraos:SO-P1-003` succeeded. | Native sync output shows SO-P1-003 moved from queued to succeeded.                               |

## Recommended Test Plan

The focused test suite should validate behavior rather than implementation details. Since SO-P1-003 is a safety boundary, tests should emphasize denial, record completeness, and native runtime preservation.

| Test Area               | Required Assertions                                                                                                      |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Disabled default        | Harness creation fails or returns inactive profile when feature flag is absent or disabled.                              |
| Enabled profile         | Explicit enablement creates a profile with stable controller ID and no live-action permission by default.                |
| Native run creation     | Evaluation run is represented by OpenClaw task or Task Flow state and includes owner, label, goal, progress, and status. |
| Screenshot metadata     | Evidence records include artifact ID, path, timestamp, source, and redaction state; summaries avoid raw screenshot data. |
| Proposal validation     | Missing target, unknown kind, or malformed proposal is denied as `unknown`.                                              |
| Observe-only action     | Fixture observe-only proposals are allowed or recorded as safe without mutation.                                         |
| Mutating action         | Local mutation proposals are denied by default when `allowLiveActions` is false.                                         |
| External action         | Posting, uploading, submitting, or purchasing proposals are denied and marked for existing approval/browser paths.       |
| Credential action       | Secret or password proposals are denied and tagged as credential-sensitive.                                              |
| Destructive action      | Delete/system-setting/install proposals are denied and require rollback notes.                                           |
| Rollback completeness   | Every outcome has rollback notes; risky proposals cannot omit rollback metadata.                                         |
| Cancellation            | Cancelled evaluations stop through native lifecycle and do not leave pending executable proposals.                       |
| Regression preservation | Existing SentraOS accelerator tests still pass.                                                                          |

The initial focused validation command should mirror the prior SentraOS workflow:

```bash
node scripts/run-vitest.mjs run --config test/vitest/vitest.unit.config.ts src/sentraos/accelerator-registry.test.ts --reporter verbose
```

If the harness receives its own test file, use the narrowest command that executes both the existing accelerator coverage and the new harness coverage:

```bash
node scripts/run-vitest.mjs run --config test/vitest/vitest.unit.config.ts src/sentraos/accelerator-registry.test.ts src/sentraos/desktop-automation-evaluation-harness.test.ts --reporter verbose
```

## Acceptance Criteria for SO-P1-003 Completion

SO-P1-003 should be considered complete only when all of the following are true.

| Criterion                | Required Evidence                                                                                                       |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Feature-gated            | `experimental.sentraOsDesktopAutomationHarness.enabled` exists and defaults off.                                        |
| No broad desktop control | `allowLiveActions` defaults to false and tests prove mutating actions are denied by default.                            |
| Native task visibility   | Evaluation runs are represented in OpenClaw-native task or flow state.                                                  |
| Screenshot handling      | Screenshot evidence is recorded as metadata/artifacts, not raw prompt or summary content.                               |
| Permission recording     | Each action proposal records the policy decision and whether approval would be required.                                |
| Outcome recording        | Each proposal records status, execution/simulation/denial, error if any, and terminal summary contribution.             |
| Rollback notes           | Every risky action includes rollback feasibility and instructions.                                                      |
| Cancellation             | Evaluation cancellation delegates to existing native lifecycle controls.                                                |
| Documentation            | Operator documentation explains the feature flag, harness mode, safety policy, artifact privacy, and future live gates. |
| Tests                    | Focused SentraOS tests pass with explicit evidence in the master tracking document.                                     |
| Native ledger sync       | `sentraos:SO-P1-003` is marked `succeeded` only after implementation, tests, docs, and tracking updates are complete.   |

## Future Live-Integration Gates

A future task may evaluate a real UI-TARS or Agent TARS runtime, but SO-P1-003 should deliberately stop short of that. Live integration should require separate approval after the harness proves its safety boundary.

| Future Gate          | Requirement Before Live Use                                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------ |
| Model/runtime import | License review, dependency risk review, resource profile, and reproducible install path.               |
| Screenshot capture   | Redaction policy, retention policy, artifact deletion path, and local-only default.                    |
| Desktop mutation     | Existing approval semantics, sandbox scoping, action-level allowlist, and rollback workflow.           |
| External services    | Browser or connector-specific confirmation path; no direct posting, payment, upload, or submission.    |
| Secrets              | No prompt injection of credentials; no model-visible secret extraction; no screenshot leak of secrets. |
| Observability        | Local logs only, with privacy-preserving summaries and no raw screenshot telemetry.                    |

## Recommended Implementation Order

The safest order is to implement the feature flag and pure policy functions first, then add native run recording, and only then add documentation and tracking updates. This avoids creating a visible harness that lacks denial-safe action classification. The implementation should remain deterministic until a later task explicitly authorizes live desktop control evaluation.

| Priority | Action                         | Rationale                                                |
| -------: | ------------------------------ | -------------------------------------------------------- |
|        1 | Feature flag and type surface  | Prevents accidental activation.                          |
|        2 | Policy and proposal schema     | Establishes denial-safe behavior before runtime linkage. |
|        3 | Native task/flow run recording | Preserves task visibility and cancellation.              |
|        4 | Evidence and rollback records  | Satisfies SO-P1-003 acceptance criteria.                 |
|        5 | Focused tests                  | Locks in disabled defaults and no broad control.         |
|        6 | Documentation and tracking     | Records completion only after validation.                |

## Definition of Done

SO-P1-003 is done when the repository contains a disabled-by-default desktop automation compatibility harness that can evaluate UI-TARS/Agent TARS-style proposals using deterministic fixtures, record screenshots and outcomes safely, classify permissions conservatively, deny broad desktop control by default, record rollback notes, preserve OpenClaw task/flow visibility and cancellation semantics, pass focused tests, and update the master tracking document plus native OpenClaw task ledger.
