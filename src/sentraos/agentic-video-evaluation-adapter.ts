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

export const AGENTIC_VIDEO_EVALUATION_ADAPTER_CONTROLLER_ID =
  "sentraos/agentic-video-evaluation-adapter" as const;

export const AGENTIC_VIDEO_EVALUATION_POLICY_VERSION = "sentraos-agentic-video-policy-v1" as const;

export const AGENTIC_VIDEO_REQUIRED_PRESERVATION_RULE_IDS = [
  "preserve-agent-runtime",
  "preserve-task-ledger",
  "preserve-plugin-boundary",
  "preserve-media-provider-boundary",
  "preserve-approval-boundary",
  "preserve-secret-boundary",
  "preserve-resource-budget",
  "preserve-local-data-boundary",
] as const;

export type AgenticVideoEvaluationRuntime = "fixture" | "metadata-only" | "vimax-compatible";

export type AgenticVideoEvaluationFeatureFlag = {
  enabled: boolean;
  defaultRuntime: AgenticVideoEvaluationRuntime;
  allowProviderExecution: boolean;
  maxStoryboardScenes: number;
  maxEstimatedRenderSeconds: number;
  maxInputAssetBytes: number;
};

type AgenticVideoEvaluationFeatureFlagConfig = NonNullable<
  NonNullable<AgentDefaultsConfig["experimental"]>["sentraOsAgenticVideoEvaluation"]
>;

export type AgenticVideoEvaluationProfile = {
  readonly controllerId: typeof AGENTIC_VIDEO_EVALUATION_ADAPTER_CONTROLLER_ID;
  readonly policyVersion: typeof AGENTIC_VIDEO_EVALUATION_POLICY_VERSION;
  readonly ownerKey: string;
  readonly goal: string;
  readonly requesterOrigin?: TaskFlowRecord["requesterOrigin"];
  readonly enabled: boolean;
  readonly defaultRuntime: AgenticVideoEvaluationRuntime;
  readonly allowProviderExecution: boolean;
  readonly maxStoryboardScenes: number;
  readonly maxEstimatedRenderSeconds: number;
  readonly maxInputAssetBytes: number;
};

export type AgenticVideoMode = "generate" | "imageToVideo" | "videoToVideo";

export type AgenticVideoAssetRole =
  | "first_frame"
  | "last_frame"
  | "reference_image"
  | "reference_video"
  | "reference_audio"
  | (string & {});

export type AgenticVideoSourceAssetMetadata = {
  readonly assetId: string;
  readonly role: AgenticVideoAssetRole;
  readonly mimeType?: string;
  readonly byteLength?: number;
  readonly sourceKind: "local_file" | "remote_url" | "inline_buffer" | "unknown";
  readonly redactionState?: "metadata_only" | "redacted" | "pending_review";
};

export type AgenticVideoStoryboardScene = {
  readonly sceneId: string;
  readonly prompt: string;
  readonly durationSeconds?: number;
  readonly camera?: string;
  readonly motion?: string;
  readonly riskHints?: readonly AgenticVideoRiskClass[];
};

export type AgenticVideoPlan = {
  readonly planId: string;
  readonly title: string;
  readonly mode: AgenticVideoMode;
  readonly prompt: string;
  readonly provider?: string;
  readonly model?: string;
  readonly scenes: readonly AgenticVideoStoryboardScene[];
  readonly sourceAssets?: readonly AgenticVideoSourceAssetMetadata[];
  readonly estimatedRenderSeconds?: number;
  readonly outputAudio?: boolean;
  readonly watermark?: boolean;
  readonly createdAt?: number;
};

export type SanitizedAgenticVideoScene = {
  readonly sceneId: string;
  readonly promptDigest: string;
  readonly promptTermCount: number;
  readonly durationSeconds: number;
  readonly camera?: string;
  readonly motion?: string;
  readonly riskHints: readonly AgenticVideoRiskClass[];
};

export type SanitizedAgenticVideoPlan = {
  readonly planId: string;
  readonly title: string;
  readonly mode: AgenticVideoMode;
  readonly promptDigest: string;
  readonly promptTermCount: number;
  readonly provider?: string;
  readonly model?: string;
  readonly scenes: readonly SanitizedAgenticVideoScene[];
  readonly sourceAssets: readonly AgenticVideoSourceAssetMetadata[];
  readonly estimatedRenderSeconds: number;
  readonly outputAudio: boolean;
  readonly watermark: boolean;
  readonly createdAt: number;
};

export type AgenticVideoRiskClass =
  | "metadata_only"
  | "local_reference_asset"
  | "remote_asset"
  | "provider_execution"
  | "resource_heavy"
  | "policy_sensitive"
  | "unknown";

export type AgenticVideoPolicyDecision =
  | "allow_metadata_evaluation"
  | "simulate_storyboard"
  | "requires_security_review"
  | "requires_resource_review"
  | "requires_approval"
  | "deny";

export type AgenticVideoGateState = {
  readonly providerExecutionAllowed: boolean;
  readonly securityReviewPassed: boolean;
  readonly resourceBudgetPassed: boolean;
  readonly licenseReviewPassed: boolean;
  readonly maxStoryboardScenes: number;
  readonly maxEstimatedRenderSeconds: number;
  readonly maxInputAssetBytes: number;
};

export type AgenticVideoPolicyEvaluation = {
  readonly planId: string;
  readonly policyVersion: typeof AGENTIC_VIDEO_EVALUATION_POLICY_VERSION;
  readonly riskClass: AgenticVideoRiskClass;
  readonly decision: AgenticVideoPolicyDecision;
  readonly providerExecutionBlocked: boolean;
  readonly approvalRequired: boolean;
  readonly executable: boolean;
  readonly reason: string;
  readonly gateState: AgenticVideoGateState;
};

export type AgenticVideoBoundaryCheck = {
  readonly checkId: string;
  readonly passed: boolean;
  readonly summary: string;
  readonly recordedAt: number;
};

export type AgenticVideoBenchmark = {
  readonly plansEvaluated: number;
  readonly scenesEvaluated: number;
  readonly sourceAssetsEvaluated: number;
  readonly estimatedRenderSeconds: number;
  readonly aggregateInputAssetBytes: number;
  readonly providerExecutions: 0;
  readonly mediaPipelineLoaded: false;
  readonly storageMode: "metadata-only-fixture" | "local-adapter-metadata";
  readonly measuredAt: number;
};

export type AgenticVideoPrivacyBoundary = {
  readonly metadataOnly: true;
  readonly providerExecution: false;
  readonly mediaPipelineLoaded: false;
  readonly rawPromptsStoredInFlow: false;
  readonly rawAssetsStoredInFlow: false;
  readonly remoteTransfer: false;
};

export type AgenticVideoEvaluationRunState = {
  readonly policyVersion: typeof AGENTIC_VIDEO_EVALUATION_POLICY_VERSION;
  readonly runtime: AgenticVideoEvaluationRuntime;
  readonly mode: "fixture-media-boundary-evaluation" | "provider-execution-gated-evaluation";
  readonly preservationRuleIds: readonly (typeof AGENTIC_VIDEO_REQUIRED_PRESERVATION_RULE_IDS)[number][];
  readonly privacy: AgenticVideoPrivacyBoundary;
  readonly gates: AgenticVideoGateState;
  readonly plans: readonly SanitizedAgenticVideoPlan[];
  readonly evaluations: readonly AgenticVideoPolicyEvaluation[];
  readonly boundaryChecks: readonly AgenticVideoBoundaryCheck[];
  readonly benchmarks: readonly AgenticVideoBenchmark[];
};

export type CreateAgenticVideoEvaluationRunParams = {
  ownerKey: string;
  goal: string;
  requesterOrigin?: TaskFlowRecord["requesterOrigin"];
  notifyPolicy?: TaskNotifyPolicy;
  runtime?: AgenticVideoEvaluationRuntime;
  currentStep?: string | null;
  createdAt?: number;
  enabled?: boolean;
  experimental?: AgentDefaultsConfig["experimental"];
  allowProviderExecution?: boolean;
  securityReviewPassed?: boolean;
  resourceBudgetPassed?: boolean;
  licenseReviewPassed?: boolean;
};

export type RecordAgenticVideoPlanParams = {
  flowId: string;
  expectedRevision?: number;
  plan: AgenticVideoPlan;
  updatedAt?: number;
};

const DEFAULT_MAX_STORYBOARD_SCENES = 12;
const DEFAULT_MAX_ESTIMATED_RENDER_SECONDS = 45;
const DEFAULT_MAX_INPUT_ASSET_BYTES = 50 * 1024 * 1024;
const DEFAULT_SCENE_DURATION_SECONDS = 4;

export function isAgenticVideoEvaluationEnabled(
  experimental?: AgentDefaultsConfig["experimental"],
): boolean {
  return experimental?.sentraOsAgenticVideoEvaluation?.enabled === true;
}

export function resolveAgenticVideoEvaluationFeatureFlag(
  experimental?: AgentDefaultsConfig["experimental"],
): AgenticVideoEvaluationFeatureFlag {
  const config: Partial<AgenticVideoEvaluationFeatureFlagConfig> =
    experimental?.sentraOsAgenticVideoEvaluation ?? {};
  return {
    enabled: isAgenticVideoEvaluationEnabled(experimental),
    defaultRuntime: isAgenticVideoEvaluationRuntime(config.defaultRuntime)
      ? config.defaultRuntime
      : "fixture",
    allowProviderExecution: config.allowProviderExecution === true,
    maxStoryboardScenes: positiveIntegerOr(
      config.maxStoryboardScenes,
      DEFAULT_MAX_STORYBOARD_SCENES,
    ),
    maxEstimatedRenderSeconds: positiveIntegerOr(
      config.maxEstimatedRenderSeconds,
      DEFAULT_MAX_ESTIMATED_RENDER_SECONDS,
    ),
    maxInputAssetBytes: positiveIntegerOr(config.maxInputAssetBytes, DEFAULT_MAX_INPUT_ASSET_BYTES),
  };
}

export function createAgenticVideoEvaluationProfile(params: {
  ownerKey: string;
  goal: string;
  requesterOrigin?: TaskFlowRecord["requesterOrigin"];
  experimental?: AgentDefaultsConfig["experimental"];
  enabled?: boolean;
  defaultRuntime?: AgenticVideoEvaluationRuntime;
  allowProviderExecution?: boolean;
  maxStoryboardScenes?: number;
  maxEstimatedRenderSeconds?: number;
  maxInputAssetBytes?: number;
}): AgenticVideoEvaluationProfile {
  const flag = resolveAgenticVideoEvaluationFeatureFlag(params.experimental);
  return {
    controllerId: AGENTIC_VIDEO_EVALUATION_ADAPTER_CONTROLLER_ID,
    policyVersion: AGENTIC_VIDEO_EVALUATION_POLICY_VERSION,
    ownerKey: params.ownerKey,
    goal: params.goal,
    requesterOrigin: params.requesterOrigin,
    enabled: params.enabled ?? flag.enabled,
    defaultRuntime: params.defaultRuntime ?? flag.defaultRuntime,
    allowProviderExecution: params.allowProviderExecution ?? flag.allowProviderExecution,
    maxStoryboardScenes: params.maxStoryboardScenes ?? flag.maxStoryboardScenes,
    maxEstimatedRenderSeconds: params.maxEstimatedRenderSeconds ?? flag.maxEstimatedRenderSeconds,
    maxInputAssetBytes: params.maxInputAssetBytes ?? flag.maxInputAssetBytes,
  };
}

export function createAgenticVideoEvaluationRun(
  params: CreateAgenticVideoEvaluationRunParams,
): TaskFlowRecord {
  const flag = resolveAgenticVideoEvaluationFeatureFlag(params.experimental);
  const enabled = params.enabled ?? flag.enabled;
  if (!enabled) {
    throw new Error(
      "SentraOS agentic video evaluation adapter is disabled. Enable agents.defaults.experimental.sentraOsAgenticVideoEvaluation.enabled before creating evaluation runs.",
    );
  }

  const gates: AgenticVideoGateState = {
    providerExecutionAllowed: params.allowProviderExecution ?? flag.allowProviderExecution,
    securityReviewPassed: params.securityReviewPassed === true,
    resourceBudgetPassed: params.resourceBudgetPassed === true,
    licenseReviewPassed: params.licenseReviewPassed === true,
    maxStoryboardScenes: flag.maxStoryboardScenes,
    maxEstimatedRenderSeconds: flag.maxEstimatedRenderSeconds,
    maxInputAssetBytes: flag.maxInputAssetBytes,
  };
  const runtime = params.runtime ?? flag.defaultRuntime;
  const state = buildInitialAgenticVideoState({ runtime, gates });

  return createManagedTaskFlow({
    ownerKey: params.ownerKey,
    controllerId: AGENTIC_VIDEO_EVALUATION_ADAPTER_CONTROLLER_ID,
    goal: params.goal,
    requesterOrigin: params.requesterOrigin,
    notifyPolicy: params.notifyPolicy,
    currentStep: params.currentStep ?? "agentic-video-evaluation-created",
    stateJson: stateToJsonValue(state),
    createdAt: params.createdAt,
  });
}

export function recordAgenticVideoPlan(params: RecordAgenticVideoPlanParams): {
  evaluation: AgenticVideoPolicyEvaluation;
  benchmark: AgenticVideoBenchmark;
  update: ReturnType<typeof updateFlowRecordByIdExpectedRevision>;
} {
  const flow = requireAgenticVideoEvaluationFlow(params.flowId);
  const state = readAgenticVideoEvaluationState(flow);
  const plan = sanitizeAgenticVideoPlan(params.plan);
  const evaluation = evaluateAgenticVideoPlan({ plan, gates: state.gates });
  const benchmark = buildAgenticVideoBenchmark({
    plans: [...state.plans, plan],
    measuredAt: params.updatedAt,
  });
  const nextState: AgenticVideoEvaluationRunState = {
    ...state,
    plans: [...state.plans, plan],
    evaluations: [...state.evaluations, evaluation],
    benchmarks: [...state.benchmarks, benchmark],
  };
  const update = updateFlowRecordByIdExpectedRevision({
    flowId: flow.flowId,
    expectedRevision: params.expectedRevision ?? flow.revision,
    patch: {
      currentStep: "agentic-video-plan-evaluated",
      stateJson: stateToJsonValue(nextState),
      updatedAt: params.updatedAt,
    },
  });
  return { evaluation, benchmark, update };
}

export function recordAgenticVideoBoundaryCheck(params: {
  flowId: string;
  expectedRevision?: number;
  check: Omit<AgenticVideoBoundaryCheck, "recordedAt"> & { readonly recordedAt?: number };
  updatedAt?: number;
}) {
  const flow = requireAgenticVideoEvaluationFlow(params.flowId);
  const state = readAgenticVideoEvaluationState(flow);
  const check: AgenticVideoBoundaryCheck = {
    ...params.check,
    recordedAt: params.check.recordedAt ?? params.updatedAt ?? Date.now(),
  };
  const nextState: AgenticVideoEvaluationRunState = {
    ...state,
    boundaryChecks: [...state.boundaryChecks, check],
  };
  return updateFlowRecordByIdExpectedRevision({
    flowId: flow.flowId,
    expectedRevision: params.expectedRevision ?? flow.revision,
    patch: {
      currentStep: "agentic-video-boundary-check-recorded",
      stateJson: stateToJsonValue(nextState),
      updatedAt: params.updatedAt,
    },
  });
}

export function evaluateAgenticVideoPlan(params: {
  plan: SanitizedAgenticVideoPlan;
  gates: AgenticVideoGateState;
}): AgenticVideoPolicyEvaluation {
  const plan = params.plan;
  const gates = params.gates;
  const riskClass = classifyAgenticVideoPlan(plan, gates);
  const approvalRequired = riskClass === "provider_execution" || gates.providerExecutionAllowed;

  if (riskClass === "unknown") {
    return buildPolicyEvaluation({
      planId: plan.planId,
      riskClass,
      decision: "deny",
      executable: false,
      approvalRequired: false,
      providerExecutionBlocked: true,
      reason: "The plan lacks enough metadata to classify the media generation request safely.",
      gateState: gates,
    });
  }
  if (riskClass === "policy_sensitive") {
    return buildPolicyEvaluation({
      planId: plan.planId,
      riskClass,
      decision: "requires_security_review",
      executable: false,
      approvalRequired: true,
      providerExecutionBlocked: true,
      reason:
        "The plan contains policy-sensitive media hints and must pass a separate safety review.",
      gateState: gates,
    });
  }
  if (riskClass === "resource_heavy") {
    return buildPolicyEvaluation({
      planId: plan.planId,
      riskClass,
      decision: "requires_resource_review",
      executable: false,
      approvalRequired: true,
      providerExecutionBlocked: true,
      reason: "The plan exceeds configured scene, render-time, or input-asset budgets.",
      gateState: gates,
    });
  }
  if (riskClass === "remote_asset") {
    return buildPolicyEvaluation({
      planId: plan.planId,
      riskClass,
      decision: "requires_security_review",
      executable: false,
      approvalRequired: true,
      providerExecutionBlocked: true,
      reason:
        "Remote media references require security and license review before provider execution.",
      gateState: gates,
    });
  }
  if (!allProviderExecutionGatesPassed(gates)) {
    return buildPolicyEvaluation({
      planId: plan.planId,
      riskClass,
      decision: riskClass === "metadata_only" ? "allow_metadata_evaluation" : "simulate_storyboard",
      executable: false,
      approvalRequired,
      providerExecutionBlocked: true,
      reason:
        "Provider execution remains blocked; only metadata-only storyboard evaluation is allowed.",
      gateState: gates,
    });
  }
  return buildPolicyEvaluation({
    planId: plan.planId,
    riskClass: "provider_execution",
    decision: "requires_approval",
    executable: false,
    approvalRequired: true,
    providerExecutionBlocked: false,
    reason:
      "All evaluation gates passed, but live provider execution still requires an explicit approval boundary.",
    gateState: gates,
  });
}

export function classifyAgenticVideoPlan(
  plan: SanitizedAgenticVideoPlan,
  gates: AgenticVideoGateState,
): AgenticVideoRiskClass {
  if (!plan.planId || !plan.title || plan.promptTermCount === 0 || plan.scenes.length === 0) {
    return "unknown";
  }
  if (plan.scenes.some((scene) => scene.riskHints.includes("policy_sensitive"))) {
    return "policy_sensitive";
  }
  if (
    plan.scenes.length > gates.maxStoryboardScenes ||
    plan.estimatedRenderSeconds > gates.maxEstimatedRenderSeconds ||
    sumAssetBytes(plan.sourceAssets) > gates.maxInputAssetBytes
  ) {
    return "resource_heavy";
  }
  if (plan.sourceAssets.some((asset) => asset.sourceKind === "remote_url")) {
    return "remote_asset";
  }
  if (
    plan.sourceAssets.some(
      (asset) => asset.sourceKind === "local_file" || asset.sourceKind === "inline_buffer",
    )
  ) {
    return "local_reference_asset";
  }
  return "metadata_only";
}

export function finishAgenticVideoEvaluationRun(params: {
  flowId: string;
  expectedRevision?: number;
  currentStep?: string | null;
  endedAt?: number;
  updatedAt?: number;
}) {
  const flow = requireAgenticVideoEvaluationFlow(params.flowId);
  return finishFlow({
    flowId: flow.flowId,
    expectedRevision: params.expectedRevision ?? flow.revision,
    currentStep: params.currentStep ?? "agentic-video-evaluation-complete",
    stateJson: flow.stateJson,
    updatedAt: params.updatedAt ?? params.endedAt,
    endedAt: params.endedAt ?? params.updatedAt ?? Date.now(),
  });
}

export function failAgenticVideoEvaluationRun(params: {
  flowId: string;
  expectedRevision?: number;
  error?: string;
  blockedSummary?: string | null;
  endedAt?: number;
  updatedAt?: number;
}) {
  const flow = requireAgenticVideoEvaluationFlow(params.flowId);
  return failFlow({
    flowId: flow.flowId,
    expectedRevision: params.expectedRevision ?? flow.revision,
    currentStep: "agentic-video-evaluation-failed",
    stateJson: flow.stateJson,
    blockedSummary: params.blockedSummary ?? params.error ?? null,
    updatedAt: params.updatedAt ?? params.endedAt,
    endedAt: params.endedAt ?? params.updatedAt ?? Date.now(),
  });
}

export async function cancelAgenticVideoEvaluationRun(params: {
  cfg: OpenClawConfig;
  flowId: string;
}): Promise<Awaited<ReturnType<typeof cancelFlowById>>> {
  requireAgenticVideoEvaluationFlow(params.flowId);
  return cancelFlowById({ cfg: params.cfg, flowId: params.flowId });
}

function requireAgenticVideoEvaluationFlow(flowId: string): TaskFlowRecord {
  const flow = getTaskFlowById(flowId);
  if (!flow) {
    throw new Error("Agentic video evaluation run not found.");
  }
  if (flow.controllerId !== AGENTIC_VIDEO_EVALUATION_ADAPTER_CONTROLLER_ID) {
    throw new Error("TaskFlow is not managed by the agentic video evaluation adapter.");
  }
  return flow;
}

function buildInitialAgenticVideoState(params: {
  runtime: AgenticVideoEvaluationRuntime;
  gates: AgenticVideoGateState;
}): AgenticVideoEvaluationRunState {
  return {
    policyVersion: AGENTIC_VIDEO_EVALUATION_POLICY_VERSION,
    runtime: params.runtime,
    mode: params.gates.providerExecutionAllowed
      ? "provider-execution-gated-evaluation"
      : "fixture-media-boundary-evaluation",
    preservationRuleIds: AGENTIC_VIDEO_REQUIRED_PRESERVATION_RULE_IDS,
    privacy: {
      metadataOnly: true,
      providerExecution: false,
      mediaPipelineLoaded: false,
      rawPromptsStoredInFlow: false,
      rawAssetsStoredInFlow: false,
      remoteTransfer: false,
    },
    gates: params.gates,
    plans: [],
    evaluations: [],
    boundaryChecks: [],
    benchmarks: [],
  };
}

function readAgenticVideoEvaluationState(flow: TaskFlowRecord): AgenticVideoEvaluationRunState {
  const state = flow.stateJson as AgenticVideoEvaluationRunState | null | undefined;
  if (!state || state.policyVersion !== AGENTIC_VIDEO_EVALUATION_POLICY_VERSION) {
    throw new Error("TaskFlow does not contain a valid agentic video evaluation state.");
  }
  return state;
}

function sanitizeAgenticVideoPlan(plan: AgenticVideoPlan): SanitizedAgenticVideoPlan {
  const createdAt = plan.createdAt ?? Date.now();
  const scenes = plan.scenes.map((scene) => sanitizeAgenticVideoScene(scene));
  const sourceAssets = (plan.sourceAssets ?? []).map((asset) => sanitizeSourceAsset(asset));
  return {
    planId: plan.planId.trim(),
    title: plan.title.trim(),
    mode: plan.mode,
    promptDigest: digestText(plan.prompt),
    promptTermCount: countTerms(plan.prompt),
    provider: plan.provider?.trim() || undefined,
    model: plan.model?.trim() || undefined,
    scenes,
    sourceAssets,
    estimatedRenderSeconds: positiveIntegerOr(
      plan.estimatedRenderSeconds,
      scenes.reduce((total, scene) => total + scene.durationSeconds, 0),
    ),
    outputAudio: plan.outputAudio === true,
    watermark: plan.watermark === true,
    createdAt,
  };
}

function sanitizeAgenticVideoScene(scene: AgenticVideoStoryboardScene): SanitizedAgenticVideoScene {
  return {
    sceneId: scene.sceneId.trim(),
    promptDigest: digestText(scene.prompt),
    promptTermCount: countTerms(scene.prompt),
    durationSeconds: positiveIntegerOr(scene.durationSeconds, DEFAULT_SCENE_DURATION_SECONDS),
    camera: scene.camera?.trim() || undefined,
    motion: scene.motion?.trim() || undefined,
    riskHints: normalizeRiskHints(scene.riskHints),
  };
}

function sanitizeSourceAsset(
  asset: AgenticVideoSourceAssetMetadata,
): AgenticVideoSourceAssetMetadata {
  return {
    assetId: asset.assetId.trim(),
    role: asset.role,
    mimeType: asset.mimeType?.trim() || undefined,
    byteLength: positiveIntegerOr(asset.byteLength, 0),
    sourceKind: isSourceKind(asset.sourceKind) ? asset.sourceKind : "unknown",
    redactionState: asset.redactionState ?? "metadata_only",
  };
}

function buildAgenticVideoBenchmark(params: {
  plans: readonly SanitizedAgenticVideoPlan[];
  measuredAt?: number;
}): AgenticVideoBenchmark {
  return {
    plansEvaluated: params.plans.length,
    scenesEvaluated: params.plans.reduce((total, plan) => total + plan.scenes.length, 0),
    sourceAssetsEvaluated: params.plans.reduce(
      (total, plan) => total + plan.sourceAssets.length,
      0,
    ),
    estimatedRenderSeconds: params.plans.reduce(
      (total, plan) => total + plan.estimatedRenderSeconds,
      0,
    ),
    aggregateInputAssetBytes: params.plans.reduce(
      (total, plan) => total + sumAssetBytes(plan.sourceAssets),
      0,
    ),
    providerExecutions: 0,
    mediaPipelineLoaded: false,
    storageMode: "metadata-only-fixture",
    measuredAt: params.measuredAt ?? Date.now(),
  };
}

function buildPolicyEvaluation(
  params: Omit<AgenticVideoPolicyEvaluation, "policyVersion">,
): AgenticVideoPolicyEvaluation {
  return {
    policyVersion: AGENTIC_VIDEO_EVALUATION_POLICY_VERSION,
    ...params,
  };
}

function allProviderExecutionGatesPassed(gates: AgenticVideoGateState): boolean {
  return (
    gates.providerExecutionAllowed &&
    gates.securityReviewPassed &&
    gates.resourceBudgetPassed &&
    gates.licenseReviewPassed
  );
}

function sumAssetBytes(assets: readonly AgenticVideoSourceAssetMetadata[]): number {
  return assets.reduce((total, asset) => total + positiveIntegerOr(asset.byteLength, 0), 0);
}

function normalizeRiskHints(
  hints: readonly AgenticVideoRiskClass[] | undefined,
): readonly AgenticVideoRiskClass[] {
  if (!hints?.length) {
    return [];
  }
  return Array.from(new Set(hints.filter(isAgenticVideoRiskClass)));
}

function countTerms(value: string): number {
  return tokenize(value).length;
}

function digestText(value: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `fnv1a32:${hash.toString(16).padStart(8, "0")}`;
}

function tokenize(value: string): string[] {
  return value.toLowerCase().match(/[a-z0-9][a-z0-9_-]*/gu) ?? [];
}

function isAgenticVideoEvaluationRuntime(
  value: AgenticVideoEvaluationFeatureFlagConfig["defaultRuntime"] | undefined,
): value is AgenticVideoEvaluationRuntime {
  return value === "fixture" || value === "metadata-only" || value === "vimax-compatible";
}

function isAgenticVideoRiskClass(value: string): value is AgenticVideoRiskClass {
  return (
    value === "metadata_only" ||
    value === "local_reference_asset" ||
    value === "remote_asset" ||
    value === "provider_execution" ||
    value === "resource_heavy" ||
    value === "policy_sensitive" ||
    value === "unknown"
  );
}

function isSourceKind(value: string): value is AgenticVideoSourceAssetMetadata["sourceKind"] {
  return (
    value === "local_file" ||
    value === "remote_url" ||
    value === "inline_buffer" ||
    value === "unknown"
  );
}

function positiveIntegerOr(value: number | undefined, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return fallback;
  }
  return Math.trunc(value);
}

function stateToJsonValue(state: AgenticVideoEvaluationRunState): JsonValue {
  return state as unknown as JsonValue;
}
