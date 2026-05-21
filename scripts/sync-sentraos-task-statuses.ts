import {
  ensureTaskRegistryReady,
  listTaskRecords,
  markTaskTerminalById,
  recordTaskProgressByRunId,
} from "../src/tasks/runtime-internal.js";

const SOURCE_ID = "sentraos-openclaw-preservation-plan";
const TASK_KIND = "sentraos-implementation";

const completedTasks = new Map<string, string>([
  [
    "sentraos:SO-P0-001",
    "Loaded the implementation plan into OpenClaw’s native task registry through scripts/load-sentraos-implementation-tasks.ts.",
  ],
  [
    "sentraos:SO-P0-002",
    "Implemented the SentraOS accelerator registry with production gates, preservation controls, and focused tests.",
  ],
  [
    "sentraos:SO-P0-003",
    "Implemented the OpenClaw agent preservation contract for all SentraOS accelerator imports.",
  ],
  [
    "sentraos:SO-P0-004",
    "Implemented the three-level SentraOS LLM routing policy interface without replacing OpenClaw provider defaults.",
  ],
  [
    "sentraos:SO-P0-005",
    "Documented CopilotKit-style embedded copilot boundaries in the SentraOS integration boundary documentation.",
  ],
  [
    "sentraos:SO-P0-006",
    "Documented LEANN and Graphify-style local knowledge integration boundaries with privacy and runtime constraints.",
  ],
  [
    "sentraos:SO-P0-007",
    "Added SentraOS accelerator security gates covering prompt injection, permissions, data leakage, and dependency risk.",
  ],
  [
    "sentraos:SO-P0-008",
    "Documented the P0 OpenClaw preservation spine and accelerator import sequence.",
  ],
  [
    "sentraos:SO-P1-001",
    "Implemented the opt-in SentraOS LLM routing adapter with disabled-by-default configuration, OpenClaw override preservation, feature-gated agent-command wiring, focused tests, and operator documentation.",
  ],
  [
    "sentraos:SO-P1-002",
    "Implemented the opt-in Hernes research managed Task Flow profile with native child task creation, progress summaries, wait/resume/finalization helpers, cancellation delegation, focused tests, and operator documentation.",
  ],
  [
    "sentraos:SO-P1-003",
    "Implemented the opt-in UI-TARS/Agent TARS desktop automation compatibility evaluation harness with native managed TaskFlow runs, metadata-only screenshot evidence, conservative action policy decisions, rollback records, cancellation delegation, focused tests, and operator documentation.",
  ],
  [
    "sentraos:SO-P1-004",
    "Implemented the opt-in LEANN-style local RAG index adapter with native managed TaskFlow evaluation runs, approved-root enforcement, local-only privacy metadata, citation-producing retrieval, benchmark records, focused tests, and operator documentation.",
  ],
  [
    "sentraos:SO-P1-005",
    "Implemented the opt-in Graphify-style repository knowledge graph adapter with native managed TaskFlow evaluation runs, approved-root enforcement, local-only privacy metadata, citation-producing code-location queries, benchmark records, focused tests, and operator documentation.",
  ],
  [
    "sentraos:SO-P1-006",
    "Implemented the opt-in ViMax-style agentic video evaluation adapter with native managed TaskFlow evaluation runs, metadata-only storyboard planning, provider-execution gating, security and resource policy decisions, benchmark records, focused tests, and operator documentation.",
  ],
]);

ensureTaskRegistryReady();

const now = Date.now();
const sentraOsRecords = listTaskRecords().filter(
  (record) => record.sourceId === SOURCE_ID && record.taskKind === TASK_KIND,
);

const updates = [] as Array<{
  taskId: string;
  runId?: string;
  label?: string;
  statusBefore: string;
  statusAfter: string;
}>;

for (const record of sentraOsRecords) {
  if (!record.runId) {
    continue;
  }
  const summary = completedTasks.get(record.runId);
  if (!summary) {
    continue;
  }

  recordTaskProgressByRunId({
    runId: record.runId,
    progressSummary: summary,
    lastEventAt: now,
  });

  if (record.status !== "succeeded") {
    const updated = markTaskTerminalById({
      taskId: record.taskId,
      status: "succeeded",
      endedAt: now,
      terminalSummary: summary,
      terminalOutcome: "success",
    });
    updates.push({
      taskId: record.taskId,
      runId: record.runId,
      label: record.label,
      statusBefore: record.status,
      statusAfter: updated?.status ?? record.status,
    });
  }
}

const remaining = listTaskRecords()
  .filter((record) => record.sourceId === SOURCE_ID && record.taskKind === TASK_KIND)
  .map((record) => ({
    taskId: record.taskId,
    runId: record.runId,
    label: record.label,
    status: record.status,
  }));

console.log(
  JSON.stringify(
    {
      sourceId: SOURCE_ID,
      taskKind: TASK_KIND,
      completedRunIds: [...completedTasks.keys()],
      updated: updates.length,
      updates,
      remaining,
    },
    null,
    2,
  ),
);
