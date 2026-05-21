import type { AgentDefaultsConfig } from "../config/types.agent-defaults.js";
import {
  decideSentraOsRouting,
  type SentraOsReasoningLevel,
  type SentraOsRoutingIntent,
} from "./llm-routing-policy.js";

type AgentExperimentalConfig = NonNullable<AgentDefaultsConfig["experimental"]>;
export type SentraOsLlmRoutingAdapterConfig = NonNullable<
  AgentExperimentalConfig["sentraOsLlmRouting"]
>;

export type SentraOsLlmRoutingAdapterInput = {
  readonly experimental?: AgentDefaultsConfig["experimental"];
  readonly currentProvider: string;
  readonly currentModel: string;
  readonly hasExplicitRunOverride: boolean;
  readonly hasStoredOverride: boolean;
  readonly expectedTokenBudget?: number;
  readonly hasPrivateLocalContext?: boolean;
  readonly requiresToolMutation?: boolean;
};

export type SentraOsLlmRoutingAdapterDecision = {
  readonly enabled: boolean;
  readonly applied: boolean;
  readonly reasoningLevel: SentraOsReasoningLevel;
  readonly intent: SentraOsRoutingIntent;
  readonly targetModelRef?: string;
  readonly provider: string;
  readonly model: string;
  readonly requiredControls: readonly string[];
  readonly rationale: string;
};

const DEFAULT_SENTRAOS_ROUTING_INTENT: SentraOsRoutingIntent = "chat";

export function resolveSentraOsLlmRoutingAdapterDecision(
  input: SentraOsLlmRoutingAdapterInput,
): SentraOsLlmRoutingAdapterDecision {
  const config = input.experimental?.sentraOsLlmRouting;
  const intent = config?.intent ?? DEFAULT_SENTRAOS_ROUTING_INTENT;
  const policyDecision = decideSentraOsRouting({
    intent,
    hasPrivateLocalContext: input.hasPrivateLocalContext,
    requiresToolMutation: input.requiresToolMutation,
    expectedTokenBudget: input.expectedTokenBudget,
  });

  const baseDecision = {
    enabled: config?.enabled === true,
    applied: false,
    reasoningLevel: policyDecision.reasoningLevel,
    intent,
    provider: input.currentProvider,
    model: input.currentModel,
    requiredControls: policyDecision.requiredControls,
  } satisfies Omit<SentraOsLlmRoutingAdapterDecision, "rationale">;

  if (config?.enabled !== true) {
    return {
      ...baseDecision,
      rationale:
        "SentraOS LLM routing adapter is disabled; preserving OpenClaw provider/model selection.",
    };
  }

  if (input.hasExplicitRunOverride) {
    return {
      ...baseDecision,
      rationale:
        "Explicit per-run model override is present; SentraOS adapter preserves OpenClaw operator selection.",
    };
  }

  const preserveStoredOverrides = config.preserveStoredOverrides !== false;
  if (preserveStoredOverrides && input.hasStoredOverride) {
    return {
      ...baseDecision,
      rationale:
        "Stored session model override is present; SentraOS adapter preserves OpenClaw session selection.",
    };
  }

  const targetModelRef = selectModelRefForReasoningLevel(config, policyDecision.reasoningLevel);
  if (!targetModelRef) {
    return {
      ...baseDecision,
      rationale: `No SentraOS ${policyDecision.reasoningLevel} model is configured; preserving OpenClaw provider/model selection.`,
    };
  }

  return {
    ...baseDecision,
    applied: true,
    targetModelRef,
    rationale: `SentraOS adapter selected ${policyDecision.reasoningLevel} model for ${intent} intent while preserving OpenClaw runtime boundaries.`,
  };
}

function selectModelRefForReasoningLevel(
  config: SentraOsLlmRoutingAdapterConfig,
  reasoningLevel: SentraOsReasoningLevel,
): string | undefined {
  const raw =
    reasoningLevel === "fast"
      ? config.fastModel
      : reasoningLevel === "balanced"
        ? config.balancedModel
        : config.deepModel;
  const trimmed = raw?.trim();
  return trimmed ? trimmed : undefined;
}
