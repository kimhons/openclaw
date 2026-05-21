import type { AgentDefaultsConfig } from "../config/types.agent-defaults.js";
import type { OpenClawConfig } from "../config/types.openclaw.js";
import {
  cancelFlowById,
  completeTaskRunByRunId,
  failTaskRunByRunId,
  recordTaskRunProgressByRunId,
  runTaskInFlow,
} from "../tasks/task-executor.js";
import {
  createManagedTaskFlow,
  failFlow,
  finishFlow,
  getTaskFlowById,
  resumeFlow,
  setFlowWaiting,
} from "../tasks/task-flow-registry.js";
import type { JsonValue, TaskFlowRecord } from "../tasks/task-flow-registry.types.js";
import type {
  TaskDeliveryStatus,
  TaskNotifyPolicy,
  TaskRecord,
  TaskRuntime,
} from "../tasks/task-registry.types.js";

export const HERNES_RESEARCH_CONTROLLER_ID = "sentraos/hernes-research" as const;

export const HERNES_RESEARCH_REQUIRED_PRESERVATION_RULE_IDS = [
  "preserve-agent-runtime",
  "preserve-task-ledger",
  "preserve-subagent-control",
  "preserve-channel-delivery",
  "preserve-approval-boundary",
  "preserve-secret-boundary",
  "preserve-plugin-boundary",
] as const;

export type HernesResearchProfile = {
  readonly controllerId: typeof HERNES_RESEARCH_CONTROLLER_ID;
  readonly ownerKey: string;
  readonly goal: string;
  readonly requesterOrigin?: TaskFlowRecord["requesterOrigin"];
  readonly enabled: boolean;
};

type HernesFeatureFlagConfig = NonNullable<
  NonNullable<AgentDefaultsConfig["experimental"]>["sentraOsHernesResearch"]
>;

export type CreateHernesResearchFlowParams = {
  ownerKey: string;
  goal: string;
  requesterOrigin?: TaskFlowRecord["requesterOrigin"];
  notifyPolicy?: TaskNotifyPolicy;
  currentStep?: string | null;
  stateJson?: JsonValue | null;
  createdAt?: number;
  enabled?: boolean;
  experimental?: AgentDefaultsConfig["experimental"];
};

export type RunHernesResearchStepParams = {
  flowId: string;
  runtime: TaskRuntime;
  sourceId?: string;
  childSessionKey?: string;
  parentTaskId?: string;
  agentId?: string;
  runId?: string;
  label?: string;
  task: string;
  notifyPolicy?: TaskNotifyPolicy;
  deliveryStatus?: TaskDeliveryStatus;
  preferMetadata?: boolean;
  status?: "queued" | "running";
  startedAt?: number;
  lastEventAt?: number;
  progressSummary?: string | null;
};

export type AdvanceHernesResearchFlowParams = {
  flowId: string;
  runId: string;
  step: string;
  summary?: string | null;
  lastEventAt?: number;
};

export type WaitHernesResearchFlowParams = {
  flowId: string;
  expectedRevision?: number;
  currentStep?: string | null;
  stateJson?: JsonValue | null;
  waitJson?: JsonValue | null;
  blockedTaskId?: string | null;
  blockedSummary?: string | null;
  updatedAt?: number;
};

export type ResumeHernesResearchFlowParams = {
  flowId: string;
  expectedRevision?: number;
  currentStep?: string | null;
  stateJson?: JsonValue | null;
  updatedAt?: number;
};

export type FinishHernesResearchFlowParams = {
  flowId: string;
  expectedRevision?: number;
  terminalRunId?: string;
  currentStep?: string | null;
  stateJson?: JsonValue | null;
  terminalSummary?: string | null;
  endedAt?: number;
  updatedAt?: number;
};

export type FailHernesResearchFlowParams = {
  flowId: string;
  expectedRevision?: number;
  terminalRunId?: string;
  currentStep?: string | null;
  stateJson?: JsonValue | null;
  blockedTaskId?: string | null;
  blockedSummary?: string | null;
  error?: string;
  terminalSummary?: string | null;
  endedAt?: number;
  updatedAt?: number;
};

export function isHernesResearchEnabled(
  experimental?: AgentDefaultsConfig["experimental"],
): boolean {
  return experimental?.sentraOsHernesResearch?.enabled === true;
}

export function resolveHernesResearchFeatureFlag(
  experimental?: AgentDefaultsConfig["experimental"],
): HernesFeatureFlagConfig {
  return {
    enabled: isHernesResearchEnabled(experimental),
    defaultRuntime: experimental?.sentraOsHernesResearch?.defaultRuntime ?? "acp",
  };
}

export function createHernesResearchProfile(params: {
  ownerKey: string;
  goal: string;
  requesterOrigin?: TaskFlowRecord["requesterOrigin"];
  experimental?: AgentDefaultsConfig["experimental"];
  enabled?: boolean;
}): HernesResearchProfile {
  return {
    controllerId: HERNES_RESEARCH_CONTROLLER_ID,
    ownerKey: params.ownerKey,
    goal: params.goal,
    requesterOrigin: params.requesterOrigin,
    enabled: params.enabled ?? isHernesResearchEnabled(params.experimental),
  };
}

export function createHernesResearchFlow(params: CreateHernesResearchFlowParams): TaskFlowRecord {
  const enabled = params.enabled ?? isHernesResearchEnabled(params.experimental);
  if (!enabled) {
    throw new Error(
      "SentraOS Hernes research is disabled. Enable agents.defaults.experimental.sentraOsHernesResearch.enabled before creating Hernes flows.",
    );
  }

  return createManagedTaskFlow({
    ownerKey: params.ownerKey,
    controllerId: HERNES_RESEARCH_CONTROLLER_ID,
    goal: params.goal,
    requesterOrigin: params.requesterOrigin,
    notifyPolicy: params.notifyPolicy,
    currentStep: params.currentStep ?? "research-planning",
    stateJson: params.stateJson,
    createdAt: params.createdAt,
  });
}

export function runHernesResearchStep(
  params: RunHernesResearchStepParams,
): ReturnType<typeof runTaskInFlow> {
  return runTaskInFlow({
    flowId: params.flowId,
    runtime: params.runtime,
    sourceId: params.sourceId,
    childSessionKey: params.childSessionKey,
    parentTaskId: params.parentTaskId,
    agentId: params.agentId,
    runId: params.runId,
    label: params.label,
    task: params.task,
    notifyPolicy: params.notifyPolicy,
    deliveryStatus: params.deliveryStatus,
    preferMetadata: params.preferMetadata,
    status: params.status,
    startedAt: params.startedAt,
    lastEventAt: params.lastEventAt,
    progressSummary: params.progressSummary,
  });
}

export function advanceHernesResearchFlow(
  params: AdvanceHernesResearchFlowParams,
): ReturnType<typeof recordTaskRunProgressByRunId> {
  const summary = formatHernesProgressSummary(params.step, params.summary);
  return recordTaskRunProgressByRunId({
    runId: params.runId,
    lastEventAt: params.lastEventAt,
    progressSummary: summary,
    eventSummary: summary,
  });
}

export function waitHernesResearchFlow(params: WaitHernesResearchFlowParams) {
  const flow = requireHernesResearchFlow(params.flowId);
  return setFlowWaiting({
    flowId: flow.flowId,
    expectedRevision: params.expectedRevision ?? flow.revision,
    currentStep: params.currentStep,
    stateJson: params.stateJson,
    waitJson: params.waitJson,
    blockedTaskId: params.blockedTaskId,
    blockedSummary: params.blockedSummary,
    updatedAt: params.updatedAt,
  });
}

export function resumeHernesResearchFlow(params: ResumeHernesResearchFlowParams) {
  const flow = requireHernesResearchFlow(params.flowId);
  return resumeFlow({
    flowId: flow.flowId,
    expectedRevision: params.expectedRevision ?? flow.revision,
    status: "running",
    currentStep: params.currentStep,
    stateJson: params.stateJson,
    updatedAt: params.updatedAt,
  });
}

export function finishHernesResearchFlow(params: FinishHernesResearchFlowParams) {
  const flow = requireHernesResearchFlow(params.flowId);
  const endedAt = params.endedAt ?? params.updatedAt ?? Date.now();

  if (params.terminalRunId) {
    completeTaskRunByRunId({
      runId: params.terminalRunId,
      endedAt,
      lastEventAt: params.updatedAt ?? endedAt,
      terminalSummary: params.terminalSummary ?? "Hernes research flow completed.",
    });
  }

  return finishFlow({
    flowId: flow.flowId,
    expectedRevision: params.expectedRevision ?? flow.revision,
    currentStep: params.currentStep ?? "research-complete",
    stateJson: params.stateJson,
    updatedAt: params.updatedAt ?? endedAt,
    endedAt,
  });
}

export function failHernesResearchFlow(params: FailHernesResearchFlowParams) {
  const flow = requireHernesResearchFlow(params.flowId);
  const endedAt = params.endedAt ?? params.updatedAt ?? Date.now();

  if (params.terminalRunId) {
    failTaskRunByRunId({
      runId: params.terminalRunId,
      endedAt,
      lastEventAt: params.updatedAt ?? endedAt,
      error: params.error,
      terminalSummary: params.terminalSummary ?? params.blockedSummary ?? null,
    });
  }

  return failFlow({
    flowId: flow.flowId,
    expectedRevision: params.expectedRevision ?? flow.revision,
    currentStep: params.currentStep ?? "research-failed",
    stateJson: params.stateJson,
    blockedTaskId: params.blockedTaskId,
    blockedSummary: params.blockedSummary ?? params.error ?? null,
    updatedAt: params.updatedAt ?? endedAt,
    endedAt,
  });
}

export async function cancelHernesResearchFlow(params: {
  cfg: OpenClawConfig;
  flowId: string;
}): Promise<Awaited<ReturnType<typeof cancelFlowById>>> {
  return cancelFlowById({
    cfg: params.cfg,
    flowId: params.flowId,
  });
}

function requireHernesResearchFlow(flowId: string): TaskFlowRecord {
  const flow = getTaskFlowById(flowId);
  if (!flow) {
    throw new Error("Hernes research flow not found.");
  }
  if (flow.controllerId !== HERNES_RESEARCH_CONTROLLER_ID) {
    throw new Error("TaskFlow is not managed by the Hernes research profile.");
  }
  return flow;
}

function formatHernesProgressSummary(step: string, summary?: string | null): string {
  const normalizedStep = step.trim() || "research-progress";
  const normalizedSummary = summary?.trim();
  return normalizedSummary
    ? `Hernes research ${normalizedStep}: ${normalizedSummary}`
    : `Hernes research ${normalizedStep}.`;
}

export type HernesResearchStepRecord = TaskRecord;
