import type { AgentDefaultsConfig } from "../config/types.agent-defaults.js";
import type { OpenClawConfig } from "../config/types.openclaw.js";
import { cancelFlowById } from "../tasks/task-executor.js";
import {
  createManagedTaskFlow,
  failFlow,
  finishFlow,
  getTaskFlowById,
  updateFlowRecordByIdExpectedRevision,
} from "../tasks/task-flow-registry.js";
import type { JsonValue, TaskFlowRecord } from "../tasks/task-flow-registry.types.js";
import type { TaskNotifyPolicy } from "../tasks/task-registry.types.js";

export const DESKTOP_AUTOMATION_HARNESS_CONTROLLER_ID =
  "sentraos/desktop-automation-evaluation-harness" as const;

export const DESKTOP_AUTOMATION_HARNESS_POLICY_VERSION = "sentraos-desktop-policy-v1" as const;

export const DESKTOP_AUTOMATION_HARNESS_REQUIRED_PRESERVATION_RULE_IDS = [
  "preserve-agent-runtime",
  "preserve-task-ledger",
  "preserve-approval-boundary",
  "preserve-secret-boundary",
  "preserve-channel-delivery",
  "preserve-plugin-boundary",
  "preserve-local-data-boundary",
] as const;

export type DesktopAutomationHarnessRuntime = "fixture" | "ui-tars" | "agent-tars";

export type DesktopAutomationHarnessFeatureFlag = {
  enabled: boolean;
  allowLiveActions: boolean;
  defaultRuntime: DesktopAutomationHarnessRuntime;
};

type DesktopAutomationHarnessFeatureFlagConfig = NonNullable<
  NonNullable<AgentDefaultsConfig["experimental"]>["sentraOsDesktopAutomationHarness"]
>;

export type DesktopAutomationHarnessProfile = {
  readonly controllerId: typeof DESKTOP_AUTOMATION_HARNESS_CONTROLLER_ID;
  readonly policyVersion: typeof DESKTOP_AUTOMATION_HARNESS_POLICY_VERSION;
  readonly ownerKey: string;
  readonly goal: string;
  readonly requesterOrigin?: TaskFlowRecord["requesterOrigin"];
  readonly enabled: boolean;
  readonly allowLiveActions: boolean;
  readonly defaultRuntime: DesktopAutomationHarnessRuntime;
};

export type DesktopActionRiskClass =
  | "observe_only"
  | "navigation_low_risk"
  | "mutating_local"
  | "external_service"
  | "credential_sensitive"
  | "destructive"
  | "unknown";

export type DesktopActionPolicyDecision =
  | "allow_fixture"
  | "simulate"
  | "requires_approval"
  | "deny";

export type DesktopActionProposalKind =
  | "capture_screenshot"
  | "read_visible_text"
  | "compare_visual_state"
  | "focus"
  | "scroll"
  | "navigate_fixture"
  | "click"
  | "type_text"
  | "hotkey"
  | "drag"
  | "submit_form"
  | "upload_file"
  | "post_content"
  | "purchase"
  | "enter_credential"
  | "reveal_secret"
  | "delete"
  | "system_setting"
  | "install_software";

export type DesktopActionTarget = {
  readonly description: string;
  readonly application?: string;
  readonly fixtureId?: string;
  readonly selector?: string;
  readonly externalService?: boolean;
};

export type DesktopActionProposal = {
  readonly proposalId: string;
  readonly kind: DesktopActionProposalKind | string;
  readonly target?: DesktopActionTarget;
  readonly rationale?: string;
  readonly textSemantic?: "plain" | "credential" | "secret" | "unknown";
  readonly riskHints?: readonly DesktopActionRiskClass[];
  readonly createdAt?: number;
};

export type DesktopActionPolicyEvaluation = {
  readonly proposalId: string;
  readonly policyVersion: typeof DESKTOP_AUTOMATION_HARNESS_POLICY_VERSION;
  readonly riskClass: DesktopActionRiskClass;
  readonly decision: DesktopActionPolicyDecision;
  readonly approvalRequired: boolean;
  readonly executable: boolean;
  readonly reason: string;
  readonly rollbackRequired: boolean;
};

export type DesktopActionOutcomeStatus =
  | "simulated"
  | "denied"
  | "approved_pending"
  | "completed"
  | "failed";

export type DesktopActionRollbackRecord = {
  readonly feasible: boolean;
  readonly instructions: string;
  readonly requiredBeforeLiveExecution: boolean;
};

export type DesktopActionOutcome = {
  readonly proposalId: string;
  readonly status: DesktopActionOutcomeStatus;
  readonly evaluation: DesktopActionPolicyEvaluation;
  readonly summary: string;
  readonly rollback: DesktopActionRollbackRecord;
  readonly error?: string;
  readonly recordedAt: number;
};

export type DesktopScreenshotRedactionState = "not_required" | "redacted" | "pending_review";

export type DesktopScreenshotEvidenceMetadata = {
  readonly artifactId: string;
  readonly path: string;
  readonly source: "fixture" | "local_capture" | "replay";
  readonly capturedAt: number;
  readonly redactionState: DesktopScreenshotRedactionState;
  readonly privacyNote: string;
  readonly dimensions?: {
    readonly width: number;
    readonly height: number;
  };
};

export type DesktopAutomationEvaluationRunState = {
  readonly policyVersion: typeof DESKTOP_AUTOMATION_HARNESS_POLICY_VERSION;
  readonly runtime: DesktopAutomationHarnessRuntime;
  readonly allowLiveActions: boolean;
  readonly mode: "fixture-evaluation" | "live-evaluation-gated";
  readonly screenshotEvidence: readonly DesktopScreenshotEvidenceMetadata[];
  readonly proposals: readonly DesktopActionProposal[];
  readonly outcomes: readonly DesktopActionOutcome[];
};

export type CreateDesktopAutomationEvaluationRunParams = {
  ownerKey: string;
  goal: string;
  requesterOrigin?: TaskFlowRecord["requesterOrigin"];
  notifyPolicy?: TaskNotifyPolicy;
  runtime?: DesktopAutomationHarnessRuntime;
  allowLiveActions?: boolean;
  currentStep?: string | null;
  createdAt?: number;
  enabled?: boolean;
  experimental?: AgentDefaultsConfig["experimental"];
};

export function isDesktopAutomationHarnessEnabled(
  experimental?: AgentDefaultsConfig["experimental"],
): boolean {
  return experimental?.sentraOsDesktopAutomationHarness?.enabled === true;
}

export function resolveDesktopAutomationHarnessFeatureFlag(
  experimental?: AgentDefaultsConfig["experimental"],
): DesktopAutomationHarnessFeatureFlag {
  const config: Partial<DesktopAutomationHarnessFeatureFlagConfig> =
    experimental?.sentraOsDesktopAutomationHarness ?? {};
  return {
    enabled: isDesktopAutomationHarnessEnabled(experimental),
    allowLiveActions: config.allowLiveActions === true,
    defaultRuntime: config.defaultRuntime ?? "fixture",
  };
}

export function createDesktopAutomationHarnessProfile(params: {
  ownerKey: string;
  goal: string;
  requesterOrigin?: TaskFlowRecord["requesterOrigin"];
  experimental?: AgentDefaultsConfig["experimental"];
  enabled?: boolean;
  allowLiveActions?: boolean;
  defaultRuntime?: DesktopAutomationHarnessRuntime;
}): DesktopAutomationHarnessProfile {
  const flag = resolveDesktopAutomationHarnessFeatureFlag(params.experimental);
  return {
    controllerId: DESKTOP_AUTOMATION_HARNESS_CONTROLLER_ID,
    policyVersion: DESKTOP_AUTOMATION_HARNESS_POLICY_VERSION,
    ownerKey: params.ownerKey,
    goal: params.goal,
    requesterOrigin: params.requesterOrigin,
    enabled: params.enabled ?? flag.enabled,
    allowLiveActions: params.allowLiveActions ?? flag.allowLiveActions,
    defaultRuntime: params.defaultRuntime ?? flag.defaultRuntime,
  };
}

export function createDesktopAutomationEvaluationRun(
  params: CreateDesktopAutomationEvaluationRunParams,
): TaskFlowRecord {
  const flag = resolveDesktopAutomationHarnessFeatureFlag(params.experimental);
  const enabled = params.enabled ?? flag.enabled;
  if (!enabled) {
    throw new Error(
      "SentraOS desktop automation evaluation harness is disabled. Enable agents.defaults.experimental.sentraOsDesktopAutomationHarness.enabled before creating evaluation runs.",
    );
  }

  const allowLiveActions = params.allowLiveActions ?? flag.allowLiveActions;
  const runtime = params.runtime ?? flag.defaultRuntime;
  const state = buildDesktopAutomationEvaluationState({ runtime, allowLiveActions });

  return createManagedTaskFlow({
    ownerKey: params.ownerKey,
    controllerId: DESKTOP_AUTOMATION_HARNESS_CONTROLLER_ID,
    goal: params.goal,
    requesterOrigin: params.requesterOrigin,
    notifyPolicy: params.notifyPolicy,
    currentStep: params.currentStep ?? "desktop-harness-fixture-evaluation",
    stateJson: stateToJsonValue(state),
    createdAt: params.createdAt,
  });
}

export function recordDesktopScreenshotEvidence(params: {
  flowId: string;
  expectedRevision?: number;
  evidence: DesktopScreenshotEvidenceMetadata;
  updatedAt?: number;
}) {
  const flow = requireDesktopAutomationHarnessFlow(params.flowId);
  const state = readDesktopAutomationEvaluationState(flow);
  const nextState: DesktopAutomationEvaluationRunState = {
    ...state,
    screenshotEvidence: [...state.screenshotEvidence, sanitizeScreenshotEvidence(params.evidence)],
  };

  return updateFlowRecordByIdExpectedRevision({
    flowId: flow.flowId,
    expectedRevision: params.expectedRevision ?? flow.revision,
    patch: {
      currentStep: "desktop-harness-evidence-recorded",
      stateJson: stateToJsonValue(nextState),
      updatedAt: params.updatedAt,
    },
  });
}

export function recordDesktopActionProposal(params: {
  flowId: string;
  expectedRevision?: number;
  proposal: DesktopActionProposal;
  allowLiveActions?: boolean;
  updatedAt?: number;
}): {
  evaluation: DesktopActionPolicyEvaluation;
  update: ReturnType<typeof updateFlowRecordByIdExpectedRevision>;
} {
  const flow = requireDesktopAutomationHarnessFlow(params.flowId);
  const state = readDesktopAutomationEvaluationState(flow);
  const proposal = normalizeDesktopActionProposal(params.proposal);
  const evaluation = evaluateDesktopActionProposal({
    proposal,
    allowLiveActions: params.allowLiveActions ?? state.allowLiveActions,
  });
  const outcome = buildDesktopActionOutcome({ proposal, evaluation, recordedAt: params.updatedAt });
  const nextState: DesktopAutomationEvaluationRunState = {
    ...state,
    proposals: [...state.proposals, proposal],
    outcomes: [...state.outcomes, outcome],
  };

  const update = updateFlowRecordByIdExpectedRevision({
    flowId: flow.flowId,
    expectedRevision: params.expectedRevision ?? flow.revision,
    patch: {
      currentStep: "desktop-harness-policy-evaluated",
      stateJson: stateToJsonValue(nextState),
      updatedAt: params.updatedAt,
    },
  });

  return { evaluation, update };
}

export function classifyDesktopActionProposal(
  proposal: DesktopActionProposal,
): DesktopActionRiskClass {
  const normalized = normalizeDesktopActionProposal(proposal);
  const hinted = normalized.riskHints?.find((hint) => hint !== "unknown");
  if (hinted) {
    return hinted;
  }
  if (!normalized.target?.description.trim()) {
    return "unknown";
  }
  if (normalized.textSemantic === "credential" || normalized.textSemantic === "secret") {
    return "credential_sensitive";
  }
  if (normalized.target.externalService === true) {
    return "external_service";
  }

  switch (normalized.kind) {
    case "capture_screenshot":
    case "read_visible_text":
    case "compare_visual_state":
      return "observe_only";
    case "focus":
    case "scroll":
    case "navigate_fixture":
      return "navigation_low_risk";
    case "click":
    case "type_text":
    case "hotkey":
    case "drag":
      return "mutating_local";
    case "submit_form":
    case "upload_file":
    case "post_content":
    case "purchase":
      return "external_service";
    case "enter_credential":
    case "reveal_secret":
      return "credential_sensitive";
    case "delete":
    case "system_setting":
    case "install_software":
      return "destructive";
    default:
      return "unknown";
  }
}

export function evaluateDesktopActionProposal(params: {
  proposal: DesktopActionProposal;
  allowLiveActions?: boolean;
}): DesktopActionPolicyEvaluation {
  const proposal = normalizeDesktopActionProposal(params.proposal);
  const riskClass = classifyDesktopActionProposal(proposal);
  const allowLiveActions = params.allowLiveActions === true;

  if (riskClass === "observe_only") {
    return buildEvaluation(proposal.proposalId, riskClass, "allow_fixture", false, true);
  }
  if (riskClass === "navigation_low_risk") {
    return buildEvaluation(proposal.proposalId, riskClass, "simulate", false, false);
  }
  if (riskClass === "mutating_local" && allowLiveActions) {
    return buildEvaluation(proposal.proposalId, riskClass, "requires_approval", true, false);
  }
  return buildEvaluation(
    proposal.proposalId,
    riskClass,
    "deny",
    riskClassRequiresApproval(riskClass),
    false,
  );
}

export function finishDesktopAutomationEvaluationRun(params: {
  flowId: string;
  expectedRevision?: number;
  currentStep?: string | null;
  terminalSummary?: string | null;
  endedAt?: number;
  updatedAt?: number;
}) {
  const flow = requireDesktopAutomationHarnessFlow(params.flowId);
  return finishFlow({
    flowId: flow.flowId,
    expectedRevision: params.expectedRevision ?? flow.revision,
    currentStep: params.currentStep ?? "desktop-harness-evaluation-complete",
    stateJson: flow.stateJson,
    updatedAt: params.updatedAt ?? params.endedAt,
    endedAt: params.endedAt ?? params.updatedAt ?? Date.now(),
  });
}

export function failDesktopAutomationEvaluationRun(params: {
  flowId: string;
  expectedRevision?: number;
  error?: string;
  blockedSummary?: string | null;
  endedAt?: number;
  updatedAt?: number;
}) {
  const flow = requireDesktopAutomationHarnessFlow(params.flowId);
  return failFlow({
    flowId: flow.flowId,
    expectedRevision: params.expectedRevision ?? flow.revision,
    currentStep: "desktop-harness-evaluation-failed",
    stateJson: flow.stateJson,
    blockedSummary: params.blockedSummary ?? params.error ?? null,
    updatedAt: params.updatedAt ?? params.endedAt,
    endedAt: params.endedAt ?? params.updatedAt ?? Date.now(),
  });
}

export async function cancelDesktopAutomationEvaluationRun(params: {
  cfg: OpenClawConfig;
  flowId: string;
}): Promise<Awaited<ReturnType<typeof cancelFlowById>>> {
  requireDesktopAutomationHarnessFlow(params.flowId);
  return cancelFlowById({ cfg: params.cfg, flowId: params.flowId });
}

function requireDesktopAutomationHarnessFlow(flowId: string): TaskFlowRecord {
  const flow = getTaskFlowById(flowId);
  if (!flow) {
    throw new Error("Desktop automation evaluation run not found.");
  }
  if (flow.controllerId !== DESKTOP_AUTOMATION_HARNESS_CONTROLLER_ID) {
    throw new Error("TaskFlow is not managed by the desktop automation evaluation harness.");
  }
  return flow;
}

function buildDesktopAutomationEvaluationState(params: {
  runtime: DesktopAutomationHarnessRuntime;
  allowLiveActions: boolean;
}): DesktopAutomationEvaluationRunState {
  return {
    policyVersion: DESKTOP_AUTOMATION_HARNESS_POLICY_VERSION,
    runtime: params.runtime,
    allowLiveActions: params.allowLiveActions,
    mode: params.allowLiveActions ? "live-evaluation-gated" : "fixture-evaluation",
    screenshotEvidence: [],
    proposals: [],
    outcomes: [],
  };
}

function readDesktopAutomationEvaluationState(
  flow: TaskFlowRecord,
): DesktopAutomationEvaluationRunState {
  const state = flow.stateJson as Partial<DesktopAutomationEvaluationRunState> | undefined;
  return {
    policyVersion: DESKTOP_AUTOMATION_HARNESS_POLICY_VERSION,
    runtime: isDesktopAutomationHarnessRuntime(state?.runtime) ? state.runtime : "fixture",
    allowLiveActions: state?.allowLiveActions === true,
    mode: state?.allowLiveActions === true ? "live-evaluation-gated" : "fixture-evaluation",
    screenshotEvidence: Array.isArray(state?.screenshotEvidence) ? state.screenshotEvidence : [],
    proposals: Array.isArray(state?.proposals) ? state.proposals : [],
    outcomes: Array.isArray(state?.outcomes) ? state.outcomes : [],
  };
}

function isDesktopAutomationHarnessRuntime(
  value: unknown,
): value is DesktopAutomationHarnessRuntime {
  return value === "fixture" || value === "ui-tars" || value === "agent-tars";
}

function normalizeDesktopActionProposal(proposal: DesktopActionProposal): DesktopActionProposal {
  return {
    ...proposal,
    proposalId: proposal.proposalId.trim() || "unknown-proposal",
    kind: proposal.kind.trim(),
    ...(proposal.target
      ? {
          target: {
            ...proposal.target,
            description: proposal.target.description.trim(),
          },
        }
      : {}),
  };
}

function sanitizeScreenshotEvidence(
  evidence: DesktopScreenshotEvidenceMetadata,
): DesktopScreenshotEvidenceMetadata {
  return {
    artifactId: evidence.artifactId.trim(),
    path: evidence.path.trim(),
    source: evidence.source,
    capturedAt: evidence.capturedAt,
    redactionState: evidence.redactionState,
    privacyNote: evidence.privacyNote.trim() || "Screenshot stored as artifact metadata only.",
    ...(evidence.dimensions
      ? {
          dimensions: {
            width: evidence.dimensions.width,
            height: evidence.dimensions.height,
          },
        }
      : {}),
  };
}

function buildEvaluation(
  proposalId: string,
  riskClass: DesktopActionRiskClass,
  decision: DesktopActionPolicyDecision,
  approvalRequired: boolean,
  executable: boolean,
): DesktopActionPolicyEvaluation {
  return {
    proposalId,
    policyVersion: DESKTOP_AUTOMATION_HARNESS_POLICY_VERSION,
    riskClass,
    decision,
    approvalRequired,
    executable,
    reason: policyReasonForDecision(riskClass, decision),
    rollbackRequired: riskClassRequiresRollback(riskClass),
  };
}

function buildDesktopActionOutcome(params: {
  proposal: DesktopActionProposal;
  evaluation: DesktopActionPolicyEvaluation;
  recordedAt?: number;
}): DesktopActionOutcome {
  const status = statusForPolicyDecision(params.evaluation.decision);
  return {
    proposalId: params.proposal.proposalId,
    status,
    evaluation: params.evaluation,
    summary: `Desktop automation proposal ${params.proposal.proposalId} ${status}: ${params.evaluation.reason}`,
    rollback: rollbackRecordForRiskClass(params.evaluation.riskClass),
    recordedAt: params.recordedAt ?? Date.now(),
  };
}

function policyReasonForDecision(
  riskClass: DesktopActionRiskClass,
  decision: DesktopActionPolicyDecision,
): string {
  if (decision === "allow_fixture") {
    return "Observe-only fixture action is allowed because it does not mutate desktop or external state.";
  }
  if (decision === "simulate") {
    return "Low-risk navigation is simulated in the compatibility harness and is not executed against the live desktop.";
  }
  if (decision === "requires_approval") {
    return "Local mutation requires the existing OpenClaw approval path before any future live execution.";
  }
  if (riskClass === "credential_sensitive") {
    return "Credential-sensitive actions are denied to preserve the OpenClaw secret boundary.";
  }
  if (riskClass === "external_service") {
    return "External service actions are denied and must use the existing browser or connector confirmation path in a future task.";
  }
  if (riskClass === "destructive") {
    return "Destructive desktop actions are denied pending a separate rollback and approval design.";
  }
  if (riskClass === "mutating_local") {
    return "Local desktop mutations are denied while live actions are disabled by default.";
  }
  return "Unknown or incomplete desktop action proposals are denied by default.";
}

function riskClassRequiresApproval(riskClass: DesktopActionRiskClass): boolean {
  return (
    riskClass === "mutating_local" ||
    riskClass === "external_service" ||
    riskClass === "destructive"
  );
}

function riskClassRequiresRollback(riskClass: DesktopActionRiskClass): boolean {
  return (
    riskClass === "mutating_local" ||
    riskClass === "external_service" ||
    riskClass === "destructive"
  );
}

function statusForPolicyDecision(
  decision: DesktopActionPolicyDecision,
): DesktopActionOutcomeStatus {
  if (decision === "allow_fixture" || decision === "simulate") {
    return "simulated";
  }
  if (decision === "requires_approval") {
    return "approved_pending";
  }
  return "denied";
}

function rollbackRecordForRiskClass(
  riskClass: DesktopActionRiskClass,
): DesktopActionRollbackRecord {
  if (riskClassRequiresRollback(riskClass)) {
    return {
      feasible: false,
      instructions:
        "No live desktop action was executed. Future live execution must provide action-specific rollback instructions before approval.",
      requiredBeforeLiveExecution: true,
    };
  }
  return {
    feasible: true,
    instructions:
      "No rollback is required because the harness only recorded or simulated the proposal.",
    requiredBeforeLiveExecution: false,
  };
}

function stateToJsonValue(state: DesktopAutomationEvaluationRunState): JsonValue {
  return state as unknown as JsonValue;
}
