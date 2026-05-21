import {
  createTaskRecord,
  ensureTaskRegistryReady,
  listTaskRecords,
} from "../src/tasks/runtime-internal.js";
import type { TaskStatus } from "../src/tasks/task-registry.types.js";

type SentraOsImplementationTask = {
  readonly id: string;
  readonly priority: "P0" | "P1" | "P2";
  readonly track: string;
  readonly title: string;
  readonly acceptanceCriteria: string;
  readonly preserves: string;
  readonly status?: TaskStatus;
};

const SOURCE_ID = "sentraos-openclaw-preservation-plan";
const OWNER_KEY = "sentraos-production";
const TASK_KIND = "sentraos-implementation";

const tasks: readonly SentraOsImplementationTask[] = [
  {
    id: "SO-P0-001",
    priority: "P0",
    track: "Tracking",
    title: "Load this implementation plan into OpenClaw’s native task registry.",
    acceptanceCriteria:
      "A repeatable script creates or updates system-scoped cli task records with stable sourceId, taskKind, label, and runId values; openclaw tasks list --json can inspect them.",
    preserves: "OpenClaw task registry and SQLite persistence.",
    status: "running",
  },
  {
    id: "SO-P0-002",
    priority: "P0",
    track: "Architecture",
    title:
      "Add a SentraOS accelerator registry that classifies import candidates by capability, license posture, integration mode, and production priority.",
    acceptanceCriteria:
      "A typed registry exists in source control with validation tests; it includes CopilotKit, LEANN, OpenHuman-style daily agent UX, ViMax-style video generation, UI-TARS/Agent TARS, Graphify, LiteLLM, LangGraph, Playwright/MCP, and OWASP security controls.",
    preserves: "Existing plugin/extension pattern and package module conventions.",
  },
  {
    id: "SO-P0-003",
    priority: "P0",
    track: "Agent Runtime",
    title: "Define an OpenClawAgentPreservationContract for all SentraOS imports.",
    acceptanceCriteria:
      "The contract documents non-negotiable constraints: no runtime replacement, no unreviewed permission escalation, no bypass of task ledger, no direct secret exposure, and channel-safe outputs.",
    preserves:
      "Existing agent runtime, subagent control surface, delivery pipeline, and task ledger.",
  },
  {
    id: "SO-P0-004",
    priority: "P0",
    track: "LLM Routing",
    title:
      "Introduce a SentraOS LLM routing adapter interface without changing existing agent call sites.",
    acceptanceCriteria:
      "The adapter supports three reasoning levels, cost/latency policy metadata, model fallback policy, and audit labels; initial implementation is interface-only with tests and no forced provider migration.",
    preserves: "Current model/provider configuration and OpenClaw routing.",
  },
  {
    id: "SO-P0-005",
    priority: "P0",
    track: "Chat UX",
    title: "Add a CopilotKit compatibility brief and UI integration boundary.",
    acceptanceCriteria:
      "A documented boundary defines where CopilotKit-style in-app copilot UX can attach without replacing OpenClaw’s channel replies, CLI, or desktop runtime.",
    preserves: "Existing channels and reply delivery.",
  },
  {
    id: "SO-P0-006",
    priority: "P0",
    track: "Knowledge/RAG",
    title:
      "Add local RAG and knowledge graph integration boundaries for LEANN and Graphify-style components.",
    acceptanceCriteria:
      "A design contract defines ingestion, storage, query, privacy controls, and fallback behavior; implementation avoids coupling OpenClaw task execution directly to vector/index internals.",
    preserves: "Existing memory, file access, and task runtime boundaries.",
  },
  {
    id: "SO-P0-007",
    priority: "P0",
    track: "Security",
    title:
      "Add SentraOS import security gates based on prompt-injection, tool-permission, data-leakage, and dependency-risk checks.",
    acceptanceCriteria:
      "Each accelerator entry has a security gate status and required review evidence before implementation.",
    preserves: "Existing approvals, sandbox, secrets, and plugin trust controls.",
  },
  {
    id: "SO-P0-008",
    priority: "P0",
    track: "Documentation",
    title: "Update SentraOS/OpenClaw implementation docs with preservation-first import sequence.",
    acceptanceCriteria:
      "Documentation explains the import order, what is reused, what is wrapped, and what is deferred.",
    preserves: "Existing docs structure and CLI references.",
  },
  {
    id: "SO-P1-001",
    priority: "P1",
    track: "Agent Runtime",
    title: "Implement the first concrete LLM routing adapter behind a feature flag.",
    acceptanceCriteria:
      "Feature flag disabled by default; adapter can be selected in development without altering default OpenClaw behavior.",
    preserves: "Existing providers and runtime defaults.",
  },
  {
    id: "SO-P1-002",
    priority: "P1",
    track: "Research Agent",
    title: "Implement the Hernes research agent as a managed task-flow profile.",
    acceptanceCriteria:
      "Research jobs create task records, preserve progress summaries, and use native cancellation semantics.",
    preserves: "Task Flow and subagent task execution.",
  },
  {
    id: "SO-P1-003",
    priority: "P1",
    track: "Desktop Automation",
    title: "Add UI-TARS/Agent TARS compatibility evaluation harness.",
    acceptanceCriteria:
      "Harness records screenshots, permissions, task outcomes, and rollback notes without granting broad desktop control by default.",
    preserves: "Existing desktop automation and sandbox policies.",
  },
  {
    id: "SO-P1-004",
    priority: "P1",
    track: "Local Knowledge",
    title: "Prototype LEANN-style local index adapter for private desktop RAG.",
    acceptanceCriteria:
      "Prototype is feature-flagged, local-only, and benchmarked against storage, speed, and accuracy criteria.",
    preserves: "Existing file access and memory boundaries.",
  },
  {
    id: "SO-P1-005",
    priority: "P1",
    track: "Code Intelligence",
    title: "Prototype Graphify-style repository knowledge graph for SentraOS codebase navigation.",
    acceptanceCriteria:
      "Repository graph can answer code-location questions and produce citations to source files.",
    preserves: "Existing developer workflow and repository structure.",
  },
  {
    id: "SO-P1-006",
    priority: "P1",
    track: "Video/Media",
    title: "Evaluate ViMax-style agentic video generation as an optional extension.",
    acceptanceCriteria:
      "Extension boundary is documented; no media pipeline is loaded into the core runtime until security and resource gates pass.",
    preserves: "Core OpenClaw runtime remains lightweight.",
  },
  {
    id: "SO-P2-001",
    priority: "P2",
    track: "Product UX",
    title: "Integrate CopilotKit-style embedded copilots into selected SentraOS surfaces.",
    acceptanceCriteria:
      "UX is available in a development build and routes operations through approved agent actions.",
    preserves: "Existing channel/reply semantics.",
  },
  {
    id: "SO-P2-002",
    priority: "P2",
    track: "Observability",
    title: "Add accelerator-specific telemetry-free observability events.",
    acceptanceCriteria:
      "Local logs capture adapter decisions, task state, and security gates without leaking private prompts.",
    preserves: "Existing logging subsystem.",
  },
  {
    id: "SO-P2-003",
    priority: "P2",
    track: "Packaging",
    title: "Prepare production build profile with optional accelerator bundles.",
    acceptanceCriteria:
      "Optional imports are tree-shaken or gated; production build documents included accelerator licenses.",
    preserves: "Existing packaging and extension catalog.",
  },
  {
    id: "SO-P2-004",
    priority: "P2",
    track: "Release Readiness",
    title: "Run full compatibility, security, and regression suite.",
    acceptanceCriteria:
      "Task registry, channels, agents, CLI, and feature-gated accelerators pass release checks.",
    preserves: "Entire OpenClaw production baseline.",
  },
];

function formatTask(task: SentraOsImplementationTask): string {
  return [
    `${task.id}: ${task.title}`,
    `Track: ${task.track}. Priority: ${task.priority}.`,
    `Acceptance criteria: ${task.acceptanceCriteria}`,
    `Existing system preserved: ${task.preserves}`,
  ].join("\n");
}

ensureTaskRegistryReady();

const records = tasks.map((task) =>
  createTaskRecord({
    runtime: "cli",
    taskKind: TASK_KIND,
    sourceId: SOURCE_ID,
    ownerKey: OWNER_KEY,
    requesterSessionKey: "",
    scopeKind: "system",
    runId: `sentraos:${task.id}`,
    label: `${task.id} ${task.track}`,
    task: formatTask(task),
    status: task.status ?? "queued",
    notifyPolicy: "silent",
    deliveryStatus: "not_applicable",
    progressSummary:
      task.status === "running"
        ? "Implementation task list is being loaded into the native OpenClaw task registry."
        : undefined,
  }),
);

const sentraOsRecords = listTaskRecords().filter(
  (record) => record.taskKind === TASK_KIND && record.sourceId === SOURCE_ID,
);

console.log(
  JSON.stringify(
    {
      sourceId: SOURCE_ID,
      ownerKey: OWNER_KEY,
      loaded: records.length,
      totalSentraOsImplementationTasks: sentraOsRecords.length,
      records: records.map((record) => ({
        taskId: record.taskId,
        runId: record.runId,
        label: record.label,
        status: record.status,
      })),
    },
    null,
    2,
  ),
);
