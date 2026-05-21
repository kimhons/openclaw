import { getTaskFlowById, resetTaskFlowRegistryForTests } from "../tasks/task-flow-registry.js";
import { findTaskByRunId, resetTaskRegistryForTests } from "../tasks/task-registry.js";
import { withStateDirEnv } from "../test-helpers/state-dir-env.js";
import {
  getSentraOsAccelerator,
  listSentraOsAcceleratorsByPriority,
  SENTRAOS_ACCELERATORS,
  validateSentraOsAcceleratorRegistry,
} from "./accelerator-registry.js";
import {
  advanceHernesResearchFlow,
  cancelHernesResearchFlow,
  createHernesResearchFlow,
  HERNES_RESEARCH_CONTROLLER_ID,
  isHernesResearchEnabled,
  resolveHernesResearchFeatureFlag,
  runHernesResearchStep,
} from "./hernes-research-agent.js";
import { resolveSentraOsLlmRoutingAdapterDecision } from "./llm-routing-adapter.js";
import { decideSentraOsRouting, normalizeSentraOsReasoningLevel } from "./llm-routing-policy.js";
import {
  getOpenClawAgentPreservationRule,
  listBlockerPreservationRules,
  OPENCLAW_AGENT_PRESERVATION_CONTRACT,
} from "./openclaw-agent-preservation-contract.js";

async function withSentraOsTaskFlowStateDir(run: () => Promise<void>): Promise<void> {
  await withStateDirEnv("openclaw-sentraos-task-flow-", async () => {
    resetTaskRegistryForTests({ persist: false });
    resetTaskFlowRegistryForTests({ persist: false });
    try {
      await run();
    } finally {
      resetTaskRegistryForTests({ persist: false });
      resetTaskFlowRegistryForTests({ persist: false });
    }
  });
}

describe("sentraos accelerator preservation registry", () => {
  it("keeps blocker controls for the OpenClaw runtime, task ledger, approvals, and secrets", () => {
    const blockerRuleIds = listBlockerPreservationRules()
      .map((rule) => rule.id)
      .sort();

    expect(blockerRuleIds).toEqual([
      "preserve-agent-runtime",
      "preserve-approval-boundary",
      "preserve-secret-boundary",
      "preserve-task-ledger",
    ]);
    expect(OPENCLAW_AGENT_PRESERVATION_CONTRACT.policyId).toBe(
      "sentraos-openclaw-agent-preservation",
    );
  });

  it("exposes lookup for individual preservation rules", () => {
    const rule = getOpenClawAgentPreservationRule("preserve-task-ledger");

    expect(rule?.control).toBe("task-ledger");
    expect(rule?.productionGate).toContain("task registry");
  });

  it("validates the accelerator registry and includes the P0 import spine", () => {
    expect(validateSentraOsAcceleratorRegistry()).toEqual([]);

    const p0Ids = listSentraOsAcceleratorsByPriority("P0")
      .map((accelerator) => accelerator.id)
      .sort();

    expect(p0Ids).toEqual(["copilotkit", "langgraph", "litellm", "owasp-llm-security"]);
  });

  it("requires every accelerator to preserve at least one OpenClaw control", () => {
    for (const accelerator of SENTRAOS_ACCELERATORS) {
      expect(accelerator.preservationControls.length).toBeGreaterThan(0);
      expect(accelerator.productionGate.length).toBeGreaterThan(20);
    }
  });

  it("keeps CopilotKit as a feature-gated UX adapter rather than a runtime replacement", () => {
    const copilotKit = getSentraOsAccelerator("copilotkit");

    expect(copilotKit?.integrationMode).toBe("feature-flagged-adapter");
    expect(copilotKit?.preservationControls).toContain("channel-delivery");
    expect(copilotKit?.importDecision).toContain("not as a replacement");
  });
});

describe("sentraos llm routing policy", () => {
  it("normalizes three reasoning levels from intent and token budget", () => {
    expect(normalizeSentraOsReasoningLevel({ intent: "chat", expectedTokenBudget: 1_000 })).toBe(
      "fast",
    );
    expect(normalizeSentraOsReasoningLevel({ intent: "coding" })).toBe("balanced");
    expect(normalizeSentraOsReasoningLevel({ intent: "research" })).toBe("deep");
    expect(
      normalizeSentraOsReasoningLevel({ intent: "chat", requestedReasoningLevel: "deep" }),
    ).toBe("deep");
  });

  it("routes chat through CopilotKit-compatible UX while preserving channel delivery", () => {
    const decision = decideSentraOsRouting({ intent: "chat" });

    expect(decision.preserveOpenClawDefaultRuntime).toBe(true);
    expect(decision.reasoningLevel).toBe("fast");
    expect(decision.allowedAccelerators).toContain("copilotkit");
    expect(decision.requiredControls).toContain("preserve-channel-delivery");
  });

  it("routes private research to local RAG and knowledge graph controls", () => {
    const decision = decideSentraOsRouting({
      intent: "research",
      hasPrivateLocalContext: true,
      expectedTokenBudget: 64_000,
    });

    expect(decision.reasoningLevel).toBe("deep");
    expect(decision.allowedAccelerators).toEqual(
      expect.arrayContaining(["graphify", "leann", "litellm"]),
    );
    expect(decision.requiredControls).toEqual(
      expect.arrayContaining(["preserve-local-data-boundary", "preserve-task-ledger"]),
    );
  });

  it("requires approvals and task ledger controls for mutating tool use", () => {
    const decision = decideSentraOsRouting({ intent: "tool-use", requiresToolMutation: true });

    expect(decision.allowedAccelerators).toEqual(
      expect.arrayContaining(["langgraph", "playwright-mcp"]),
    );
    expect(decision.requiredControls).toEqual(
      expect.arrayContaining(["preserve-approval-boundary", "preserve-task-ledger"]),
    );
  });
});

describe("SentraOS LLM routing adapter", () => {
  it("preserves OpenClaw model selection when the adapter flag is disabled", () => {
    const decision = resolveSentraOsLlmRoutingAdapterDecision({
      experimental: {
        sentraOsLlmRouting: {
          enabled: false,
          fastModel: "openai/gpt-4.1-mini",
        },
      },
      currentProvider: "anthropic",
      currentModel: "claude-sonnet",
      hasExplicitRunOverride: false,
      hasStoredOverride: false,
    });

    expect(decision.enabled).toBe(false);
    expect(decision.applied).toBe(false);
    expect(decision.provider).toBe("anthropic");
    expect(decision.model).toBe("claude-sonnet");
  });

  it("selects a configured fast model for chat only when enabled", () => {
    const decision = resolveSentraOsLlmRoutingAdapterDecision({
      experimental: {
        sentraOsLlmRouting: {
          enabled: true,
          intent: "chat",
          fastModel: "openai/gpt-4.1-mini",
          balancedModel: "openai/gpt-4.1",
          deepModel: "openai/o3",
        },
      },
      currentProvider: "anthropic",
      currentModel: "claude-sonnet",
      hasExplicitRunOverride: false,
      hasStoredOverride: false,
    });

    expect(decision.enabled).toBe(true);
    expect(decision.applied).toBe(true);
    expect(decision.reasoningLevel).toBe("fast");
    expect(decision.targetModelRef).toBe("openai/gpt-4.1-mini");
    expect(decision.requiredControls).toContain("preserve-agent-runtime");
  });

  it("selects the deep model for research intent", () => {
    const decision = resolveSentraOsLlmRoutingAdapterDecision({
      experimental: {
        sentraOsLlmRouting: {
          enabled: true,
          intent: "research",
          fastModel: "openai/gpt-4.1-mini",
          balancedModel: "openai/gpt-4.1",
          deepModel: "openai/o3",
        },
      },
      currentProvider: "anthropic",
      currentModel: "claude-sonnet",
      hasExplicitRunOverride: false,
      hasStoredOverride: false,
    });

    expect(decision.applied).toBe(true);
    expect(decision.reasoningLevel).toBe("deep");
    expect(decision.targetModelRef).toBe("openai/o3");
    expect(decision.requiredControls).toContain("preserve-local-data-boundary");
  });

  it("does not override explicit OpenClaw per-run model choices", () => {
    const decision = resolveSentraOsLlmRoutingAdapterDecision({
      experimental: {
        sentraOsLlmRouting: {
          enabled: true,
          fastModel: "openai/gpt-4.1-mini",
        },
      },
      currentProvider: "anthropic",
      currentModel: "claude-sonnet",
      hasExplicitRunOverride: true,
      hasStoredOverride: false,
    });

    expect(decision.enabled).toBe(true);
    expect(decision.applied).toBe(false);
    expect(decision.provider).toBe("anthropic");
    expect(decision.model).toBe("claude-sonnet");
  });

  it("preserves stored OpenClaw session overrides by default", () => {
    const decision = resolveSentraOsLlmRoutingAdapterDecision({
      experimental: {
        sentraOsLlmRouting: {
          enabled: true,
          fastModel: "openai/gpt-4.1-mini",
        },
      },
      currentProvider: "anthropic",
      currentModel: "claude-session-model",
      hasExplicitRunOverride: false,
      hasStoredOverride: true,
    });

    expect(decision.enabled).toBe(true);
    expect(decision.applied).toBe(false);
    expect(decision.provider).toBe("anthropic");
    expect(decision.model).toBe("claude-session-model");
  });
});

describe("SentraOS Hernes research managed TaskFlow profile", () => {
  it("keeps the Hernes research feature flag disabled by default", () => {
    expect(isHernesResearchEnabled()).toBe(false);
    expect(resolveHernesResearchFeatureFlag()).toEqual({
      enabled: false,
      defaultRuntime: "acp",
    });
    expect(() =>
      createHernesResearchFlow({
        ownerKey: "agent:main:main",
        goal: "Research production blockers",
      }),
    ).toThrow("SentraOS Hernes research is disabled");
  });

  it("creates a Hernes research flow using OpenClaw managed TaskFlow primitives", async () => {
    await withSentraOsTaskFlowStateDir(async () => {
      const flow = createHernesResearchFlow({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Research production blockers",
        requesterOrigin: {
          channel: "notifychat",
          to: "notifychat:123",
        },
        createdAt: 100,
      });

      expect(flow.flowId).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u,
      );
      expect(flow.controllerId).toBe(HERNES_RESEARCH_CONTROLLER_ID);
      expect(flow.syncMode).toBe("managed");
      expect(flow.ownerKey).toBe("agent:main:main");
      expect(flow.status).toBe("queued");
      expect(flow.currentStep).toBe("research-planning");

      const storedFlow = getTaskFlowById(flow.flowId);
      expect(storedFlow?.controllerId).toBe(HERNES_RESEARCH_CONTROLLER_ID);
    });
  });

  it("spawns research child tasks under the Hernes managed flow and records progress", async () => {
    await withSentraOsTaskFlowStateDir(async () => {
      const flow = createHernesResearchFlow({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Research production blockers",
      });

      const created = runHernesResearchStep({
        flowId: flow.flowId,
        runtime: "cli",
        childSessionKey: "agent:codex:cli:research-child",
        runId: "run-hernes-research-step",
        label: "Collect accelerator evidence",
        task: "Collect accelerator evidence",
        status: "running",
        startedAt: 125,
        lastEventAt: 125,
      });

      expect(created.found).toBe(true);
      expect(created.created).toBe(true);
      expect(created.task?.parentFlowId).toBe(flow.flowId);
      expect(created.task?.ownerKey).toBe("agent:main:main");
      expect(created.task?.status).toBe("running");

      advanceHernesResearchFlow({
        flowId: flow.flowId,
        runId: "run-hernes-research-step",
        step: "source-review",
        summary: "Reviewed upstream import boundaries",
        lastEventAt: 150,
      });

      const task = findTaskByRunId("run-hernes-research-step");
      expect(task?.progressSummary).toBe(
        "Hernes research source-review: Reviewed upstream import boundaries",
      );
    });
  });

  it("cancels active Hernes child tasks through OpenClaw flow cancellation", async () => {
    await withSentraOsTaskFlowStateDir(async () => {
      const flow = createHernesResearchFlow({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Research production blockers",
      });
      const created = runHernesResearchStep({
        flowId: flow.flowId,
        runtime: "cli",
        childSessionKey: "agent:codex:cli:research-child",
        runId: "run-hernes-cancel",
        task: "Research cancellation behavior",
        status: "running",
        startedAt: 200,
        lastEventAt: 200,
      });

      expect(created.created).toBe(true);

      const cancelled = await cancelHernesResearchFlow({
        cfg: {} as never,
        flowId: flow.flowId,
      });

      expect(cancelled.found).toBe(true);
      expect(cancelled.cancelled).toBe(true);
      expect(findTaskByRunId("run-hernes-cancel")?.status).toBe("cancelled");
      expect(getTaskFlowById(flow.flowId)?.status).toBe("cancelled");
    });
  });
});
