import type { SentraOsAcceleratorId } from "./accelerator-registry.js";

export type SentraOsReasoningLevel = "fast" | "balanced" | "deep";

export type SentraOsRoutingIntent =
  | "chat"
  | "tool-use"
  | "research"
  | "coding"
  | "vision"
  | "media"
  | "safety-review";

export type SentraOsRoutingPolicyInput = {
  readonly intent: SentraOsRoutingIntent;
  readonly requestedReasoningLevel?: SentraOsReasoningLevel;
  readonly hasPrivateLocalContext?: boolean;
  readonly requiresToolMutation?: boolean;
  readonly expectedTokenBudget?: number;
};

export type SentraOsRoutingDecision = {
  readonly reasoningLevel: SentraOsReasoningLevel;
  readonly preserveOpenClawDefaultRuntime: true;
  readonly allowedAccelerators: readonly SentraOsAcceleratorId[];
  readonly requiredControls: readonly string[];
  readonly rationale: string;
};

const MAX_FAST_TOKEN_BUDGET = 8_000;
const MAX_BALANCED_TOKEN_BUDGET = 32_000;

export function normalizeSentraOsReasoningLevel(
  input: SentraOsRoutingPolicyInput,
): SentraOsReasoningLevel {
  if (input.requestedReasoningLevel) {
    return input.requestedReasoningLevel;
  }

  if (input.intent === "research" || input.intent === "safety-review") {
    return "deep";
  }

  if (input.intent === "coding" || input.intent === "tool-use" || input.intent === "vision") {
    return "balanced";
  }

  const budget = input.expectedTokenBudget ?? 0;
  if (budget > MAX_BALANCED_TOKEN_BUDGET) {
    return "deep";
  }
  if (budget > MAX_FAST_TOKEN_BUDGET) {
    return "balanced";
  }

  return "fast";
}

export function decideSentraOsRouting(input: SentraOsRoutingPolicyInput): SentraOsRoutingDecision {
  const reasoningLevel = normalizeSentraOsReasoningLevel(input);
  const allowedAccelerators = new Set<SentraOsAcceleratorId>();
  const requiredControls = new Set<string>(["preserve-agent-runtime"]);

  if (input.intent === "chat") {
    allowedAccelerators.add("copilotkit");
    requiredControls.add("preserve-channel-delivery");
  }

  if (input.intent === "research" || input.hasPrivateLocalContext) {
    allowedAccelerators.add("leann");
    allowedAccelerators.add("graphify");
    requiredControls.add("preserve-local-data-boundary");
    requiredControls.add("preserve-task-ledger");
  }

  if (input.intent === "coding") {
    allowedAccelerators.add("graphify");
    allowedAccelerators.add("langgraph");
    requiredControls.add("preserve-task-ledger");
  }

  if (input.intent === "vision") {
    allowedAccelerators.add("ui-tars-agent-tars");
    requiredControls.add("preserve-approval-boundary");
    requiredControls.add("preserve-subagent-control");
  }

  if (input.intent === "media") {
    allowedAccelerators.add("vimax-agentic-video");
    requiredControls.add("preserve-approval-boundary");
    requiredControls.add("preserve-task-ledger");
  }

  if (input.intent === "tool-use" || input.requiresToolMutation) {
    allowedAccelerators.add("langgraph");
    allowedAccelerators.add("playwright-mcp");
    requiredControls.add("preserve-approval-boundary");
    requiredControls.add("preserve-task-ledger");
  }

  if (input.intent === "safety-review") {
    allowedAccelerators.add("owasp-llm-security");
    requiredControls.add("preserve-secret-boundary");
    requiredControls.add("preserve-approval-boundary");
  }

  if (reasoningLevel === "balanced" || reasoningLevel === "deep") {
    allowedAccelerators.add("litellm");
  }

  return {
    reasoningLevel,
    preserveOpenClawDefaultRuntime: true,
    allowedAccelerators: [...allowedAccelerators].sort(),
    requiredControls: [...requiredControls].sort(),
    rationale: buildRoutingRationale(input, reasoningLevel),
  };
}

function buildRoutingRationale(
  input: SentraOsRoutingPolicyInput,
  reasoningLevel: SentraOsReasoningLevel,
): string {
  const clauses = [`Selected ${reasoningLevel} reasoning for ${input.intent} intent`];
  if (input.hasPrivateLocalContext) {
    clauses.push("private local context requires local-data controls");
  }
  if (input.requiresToolMutation) {
    clauses.push("tool mutation requires approval and task-ledger controls");
  }
  if (typeof input.expectedTokenBudget === "number") {
    clauses.push(`expected token budget is ${input.expectedTokenBudget}`);
  }
  clauses.push("OpenClaw remains the default runtime boundary");
  return `${clauses.join("; ")}.`;
}
