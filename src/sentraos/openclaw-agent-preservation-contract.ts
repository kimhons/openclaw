export type SentraOsPreservationControl =
  | "agent-runtime"
  | "task-ledger"
  | "subagent-control"
  | "channel-delivery"
  | "approval-boundary"
  | "secret-boundary"
  | "plugin-boundary"
  | "local-data-boundary";

export type SentraOsPreservationSeverity = "blocker" | "required" | "recommended";

export type OpenClawAgentPreservationRule = {
  readonly id: string;
  readonly control: SentraOsPreservationControl;
  readonly severity: SentraOsPreservationSeverity;
  readonly requirement: string;
  readonly productionGate: string;
};

export type OpenClawAgentPreservationContract = {
  readonly version: 1;
  readonly policyId: "sentraos-openclaw-agent-preservation";
  readonly summary: string;
  readonly rules: readonly OpenClawAgentPreservationRule[];
};

export const OPENCLAW_AGENT_PRESERVATION_CONTRACT: OpenClawAgentPreservationContract = {
  version: 1,
  policyId: "sentraos-openclaw-agent-preservation",
  summary:
    "SentraOS accelerators must extend OpenClaw through wrappers, adapters, and feature-gated modules. They must not replace the existing agent runtime, task ledger, subagent controls, channel delivery, approvals, or secret boundaries without an explicit compatibility review.",
  rules: [
    {
      id: "preserve-agent-runtime",
      control: "agent-runtime",
      severity: "blocker",
      requirement:
        "Accelerators must not replace OpenClaw's existing agent runtime or default execution loop. New behavior must attach through adapters, tools, plugins, profiles, or feature flags.",
      productionGate:
        "A compatibility review must show that default agent start, cancellation, progress, and terminal behavior are unchanged when the accelerator is disabled.",
    },
    {
      id: "preserve-task-ledger",
      control: "task-ledger",
      severity: "blocker",
      requirement:
        "Long-running SentraOS work must create or update records in OpenClaw's native task ledger instead of maintaining an invisible parallel queue.",
      productionGate:
        "The accelerator must expose inspectable task labels, progress summaries, terminal states, and cancellation behavior through the existing task registry or Task Flow runtime.",
    },
    {
      id: "preserve-subagent-control",
      control: "subagent-control",
      severity: "required",
      requirement:
        "Subagents launched by SentraOS features must remain visible to existing subagent list, steer, and kill controls for the controlling session.",
      productionGate:
        "A manual or automated control test must demonstrate that a spawned subagent can be listed and stopped without accelerator-specific tooling.",
    },
    {
      id: "preserve-channel-delivery",
      control: "channel-delivery",
      severity: "required",
      requirement:
        "Copilot and chat UX imports must route final user-visible outputs through OpenClaw's channel-safe delivery pipeline or a documented equivalent boundary.",
      productionGate:
        "The accelerator must not write directly to external channels, browsers, desktops, or notification surfaces unless the existing delivery/approval layer authorizes it.",
    },
    {
      id: "preserve-approval-boundary",
      control: "approval-boundary",
      severity: "blocker",
      requirement:
        "Accelerators must not bypass existing approval, sandbox, browser-operation, payment, posting, or desktop-control safeguards.",
      productionGate:
        "Any tool that can mutate external state must declare its approval requirements and demonstrate denial-safe behavior.",
    },
    {
      id: "preserve-secret-boundary",
      control: "secret-boundary",
      severity: "blocker",
      requirement:
        "Imported projects must not receive raw secrets, environment variables, OAuth tokens, or connector credentials unless a narrow secret-resolution adapter explicitly grants access.",
      productionGate:
        "Security review confirms least-privilege credential access and no secret values in prompts, logs, telemetry, or task summaries.",
    },
    {
      id: "preserve-plugin-boundary",
      control: "plugin-boundary",
      severity: "required",
      requirement:
        "Optional accelerators must be feature-gated and packaged so the core runtime remains usable without the accelerator's dependencies.",
      productionGate:
        "Build and startup checks pass with the accelerator disabled, and documentation states the dependency, license, and enablement path.",
    },
    {
      id: "preserve-local-data-boundary",
      control: "local-data-boundary",
      severity: "required",
      requirement:
        "Local RAG, knowledge graph, and memory accelerators must treat user files, code, embeddings, and indexes as private local data unless an explicit export path is approved.",
      productionGate:
        "The accelerator documents storage location, deletion behavior, export behavior, and fallback behavior when the local index is unavailable.",
    },
  ],
};

export function getOpenClawAgentPreservationRule(
  id: string,
): OpenClawAgentPreservationRule | undefined {
  return OPENCLAW_AGENT_PRESERVATION_CONTRACT.rules.find((rule) => rule.id === id);
}

export function listBlockerPreservationRules(): readonly OpenClawAgentPreservationRule[] {
  return OPENCLAW_AGENT_PRESERVATION_CONTRACT.rules.filter((rule) => rule.severity === "blocker");
}
