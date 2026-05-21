import type { SentraOsPreservationControl } from "./openclaw-agent-preservation-contract.js";

export type SentraOsAcceleratorId =
  | "copilotkit"
  | "leann"
  | "openhuman-daily-agent-ux"
  | "vimax-agentic-video"
  | "ui-tars-agent-tars"
  | "graphify"
  | "litellm"
  | "langgraph"
  | "playwright-mcp"
  | "owasp-llm-security";

export type SentraOsAcceleratorCapability =
  | "embedded-copilot-ux"
  | "local-rag"
  | "daily-life-agent-ux"
  | "agentic-video-generation"
  | "multimodal-desktop-control"
  | "knowledge-graph"
  | "llm-routing"
  | "durable-agent-execution"
  | "browser-automation"
  | "security-controls";

export type SentraOsIntegrationMode =
  | "wrap-existing-runtime"
  | "feature-flagged-adapter"
  | "optional-plugin"
  | "documentation-only-gate"
  | "evaluation-harness";

export type SentraOsProductionPriority = "P0" | "P1" | "P2" | "defer";

export type SentraOsLicensePosture =
  | "mit-compatible"
  | "permissive-review-required"
  | "policy-documentation"
  | "unknown-review-required";

export type SentraOsSecurityGateStatus =
  | "approved-for-boundary-design"
  | "requires-dependency-review"
  | "requires-runtime-sandbox"
  | "requires-license-review"
  | "documentation-control";

export type SentraOsAccelerator = {
  readonly id: SentraOsAcceleratorId;
  readonly name: string;
  readonly summary: string;
  readonly capabilities: readonly SentraOsAcceleratorCapability[];
  readonly integrationMode: SentraOsIntegrationMode;
  readonly productionPriority: SentraOsProductionPriority;
  readonly licensePosture: SentraOsLicensePosture;
  readonly securityGateStatus: SentraOsSecurityGateStatus;
  readonly preservationControls: readonly SentraOsPreservationControl[];
  readonly importDecision: string;
  readonly productionGate: string;
  readonly references: readonly string[];
};

export const SENTRAOS_ACCELERATORS: readonly SentraOsAccelerator[] = [
  {
    id: "copilotkit",
    name: "CopilotKit",
    summary:
      "In-app copilot UX patterns for embedding agent chat and action surfaces into SentraOS interfaces.",
    capabilities: ["embedded-copilot-ux"],
    integrationMode: "feature-flagged-adapter",
    productionPriority: "P0",
    licensePosture: "permissive-review-required",
    securityGateStatus: "requires-dependency-review",
    preservationControls: ["channel-delivery", "approval-boundary", "plugin-boundary"],
    importDecision:
      "Use as a UX acceleration reference and potential adapter, not as a replacement for OpenClaw channel delivery or task ownership.",
    productionGate:
      "Copilot UI actions must map to approved OpenClaw agent actions and task records before any production enablement.",
    references: ["https://www.copilotkit.ai/"],
  },
  {
    id: "leann",
    name: "LEANN",
    summary:
      "Small local vector index and RAG approach for private desktop-scale retrieval with reduced storage overhead.",
    capabilities: ["local-rag"],
    integrationMode: "feature-flagged-adapter",
    productionPriority: "P1",
    licensePosture: "mit-compatible",
    securityGateStatus: "requires-runtime-sandbox",
    preservationControls: ["local-data-boundary", "plugin-boundary", "task-ledger"],
    importDecision:
      "Prototype as a local-only retrieval adapter with explicit storage, deletion, and fallback behavior.",
    productionGate:
      "Local index operations must be scoped to approved files and must not leak embeddings, prompts, or retrieved private content through telemetry.",
    references: ["User-supplied LEANN project reference"],
  },
  {
    id: "openhuman-daily-agent-ux",
    name: "OpenHuman-style Daily Agent UX",
    summary:
      "Human-centered daily assistant UX pattern emphasizing simple onboarding and desktop-first behavior.",
    capabilities: ["daily-life-agent-ux"],
    integrationMode: "documentation-only-gate",
    productionPriority: "P1",
    licensePosture: "unknown-review-required",
    securityGateStatus: "requires-license-review",
    preservationControls: ["agent-runtime", "channel-delivery", "approval-boundary"],
    importDecision:
      "Use as product UX inspiration until repository, license, and runtime design are reviewed.",
    productionGate:
      "No code import until license and architecture review prove compatibility with OpenClaw runtime boundaries.",
    references: ["User-supplied OpenHuman reference"],
  },
  {
    id: "vimax-agentic-video",
    name: "ViMax-style Agentic Video Generation",
    summary: "Agentic video generation workflow to evaluate as an optional media extension.",
    capabilities: ["agentic-video-generation"],
    integrationMode: "evaluation-harness",
    productionPriority: "P1",
    licensePosture: "mit-compatible",
    securityGateStatus: "requires-runtime-sandbox",
    preservationControls: ["plugin-boundary", "approval-boundary", "task-ledger"],
    importDecision:
      "Evaluate behind an optional plugin boundary; keep heavy media dependencies out of the core runtime.",
    productionGate:
      "Video generation must run as an inspectable task with explicit resource, safety, and output approval controls.",
    references: ["User-supplied ViMax project reference"],
  },
  {
    id: "ui-tars-agent-tars",
    name: "UI-TARS / Agent TARS",
    summary:
      "Multimodal desktop and GUI-control agent stack useful for controlled evaluation of computer-use capabilities.",
    capabilities: ["multimodal-desktop-control"],
    integrationMode: "evaluation-harness",
    productionPriority: "P1",
    licensePosture: "permissive-review-required",
    securityGateStatus: "requires-runtime-sandbox",
    preservationControls: ["approval-boundary", "subagent-control", "task-ledger"],
    importDecision:
      "Create a constrained harness before importing any desktop-control runtime into production.",
    productionGate:
      "GUI-control actions must preserve OpenClaw approval semantics, screenshot privacy controls, cancellation, and auditability.",
    references: ["https://github.com/bytedance/UI-TARS-desktop"],
  },
  {
    id: "graphify",
    name: "Graphify",
    summary:
      "Codebase and document knowledge graph approach for making repositories, schemas, scripts, and docs queryable.",
    capabilities: ["knowledge-graph"],
    integrationMode: "feature-flagged-adapter",
    productionPriority: "P1",
    licensePosture: "mit-compatible",
    securityGateStatus: "requires-dependency-review",
    preservationControls: ["local-data-boundary", "plugin-boundary", "task-ledger"],
    importDecision:
      "Prototype as an optional local repository intelligence adapter for SentraOS development workflows.",
    productionGate:
      "Graph ingestion must cite local files, avoid uncontrolled external uploads, and expose indexing work through task records.",
    references: ["User-supplied Graphify project reference"],
  },
  {
    id: "litellm",
    name: "LiteLLM",
    summary:
      "LLM proxy and routing layer candidate for model fallback, budget, and provider abstraction.",
    capabilities: ["llm-routing"],
    integrationMode: "wrap-existing-runtime",
    productionPriority: "P0",
    licensePosture: "permissive-review-required",
    securityGateStatus: "requires-dependency-review",
    preservationControls: ["agent-runtime", "secret-boundary", "plugin-boundary"],
    importDecision:
      "Implement SentraOS routing interfaces first; only connect LiteLLM through a feature flag after provider and secret handling review.",
    productionGate:
      "Routing must preserve current OpenClaw defaults and must not expose provider keys to prompts, logs, or imported code.",
    references: ["https://docs.litellm.ai/docs/simple_proxy"],
  },
  {
    id: "langgraph",
    name: "LangGraph",
    summary:
      "Durable state-machine style agent execution candidate for complex research or multi-step task flows.",
    capabilities: ["durable-agent-execution"],
    integrationMode: "wrap-existing-runtime",
    productionPriority: "P0",
    licensePosture: "permissive-review-required",
    securityGateStatus: "requires-dependency-review",
    preservationControls: ["task-ledger", "agent-runtime", "subagent-control"],
    importDecision:
      "Map LangGraph-style durability concepts onto OpenClaw Task Flow before adding any runtime dependency.",
    productionGate:
      "Durable flows must remain inspectable and cancellable through the native task ledger.",
    references: ["https://docs.langchain.com/oss/python/langgraph/overview"],
  },
  {
    id: "playwright-mcp",
    name: "Playwright MCP",
    summary:
      "Browser automation connector candidate for repeatable browsing tasks under explicit user/session control.",
    capabilities: ["browser-automation"],
    integrationMode: "optional-plugin",
    productionPriority: "P1",
    licensePosture: "permissive-review-required",
    securityGateStatus: "requires-runtime-sandbox",
    preservationControls: ["approval-boundary", "task-ledger", "plugin-boundary"],
    importDecision:
      "Keep browser automation behind MCP/tool boundaries and explicit confirmation policies for sensitive actions.",
    productionGate:
      "Posting, purchasing, uploads, and account changes must require approval and produce task audit records.",
    references: ["Configured Playwright MCP server"],
  },
  {
    id: "owasp-llm-security",
    name: "OWASP LLM Security Controls",
    summary:
      "Security-control baseline for prompt injection, tool misuse, data leakage, and model supply-chain risks.",
    capabilities: ["security-controls"],
    integrationMode: "documentation-only-gate",
    productionPriority: "P0",
    licensePosture: "policy-documentation",
    securityGateStatus: "documentation-control",
    preservationControls: ["approval-boundary", "secret-boundary", "local-data-boundary"],
    importDecision: "Use as the minimum gate checklist for every SentraOS accelerator import.",
    productionGate:
      "Each accelerator registry row must document the security gate status, preserved controls, and production gate.",
    references: ["https://owasp.org/www-project-top-10-for-large-language-model-applications/"],
  },
] as const;

export function listSentraOsAccelerators(): readonly SentraOsAccelerator[] {
  return SENTRAOS_ACCELERATORS;
}

export function getSentraOsAccelerator(id: SentraOsAcceleratorId): SentraOsAccelerator | undefined {
  return SENTRAOS_ACCELERATORS.find((accelerator) => accelerator.id === id);
}

export function listSentraOsAcceleratorsByPriority(
  productionPriority: SentraOsProductionPriority,
): readonly SentraOsAccelerator[] {
  return SENTRAOS_ACCELERATORS.filter(
    (accelerator) => accelerator.productionPriority === productionPriority,
  );
}

export function validateSentraOsAcceleratorRegistry(
  accelerators: readonly SentraOsAccelerator[] = SENTRAOS_ACCELERATORS,
): readonly string[] {
  const errors: string[] = [];
  const ids = new Set<string>();

  for (const accelerator of accelerators) {
    if (ids.has(accelerator.id)) {
      errors.push(`Duplicate accelerator id: ${accelerator.id}`);
    }
    ids.add(accelerator.id);

    if (accelerator.capabilities.length === 0) {
      errors.push(`${accelerator.id} must declare at least one capability.`);
    }
    if (accelerator.preservationControls.length === 0) {
      errors.push(`${accelerator.id} must declare preserved OpenClaw controls.`);
    }
    if (!accelerator.importDecision.trim()) {
      errors.push(`${accelerator.id} must declare an import decision.`);
    }
    if (!accelerator.productionGate.trim()) {
      errors.push(`${accelerator.id} must declare a production gate.`);
    }
    if (accelerator.references.length === 0) {
      errors.push(`${accelerator.id} must include at least one reference.`);
    }
    if (
      accelerator.productionPriority === "P0" &&
      accelerator.securityGateStatus !== "documentation-control" &&
      !accelerator.preservationControls.includes("agent-runtime") &&
      !accelerator.preservationControls.includes("task-ledger") &&
      !accelerator.preservationControls.includes("channel-delivery")
    ) {
      errors.push(
        `${accelerator.id} is P0 and must preserve agent-runtime, task-ledger, or channel-delivery.`,
      );
    }
  }

  return errors;
}
