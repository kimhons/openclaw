import path from "node:path";
import { describe, expect, it } from "vitest";
import { getTaskFlowById, resetTaskFlowRegistryForTests } from "../tasks/task-flow-registry.js";
import { resetTaskRegistryForTests } from "../tasks/task-registry.js";
import { withTempDir } from "../test-helpers/temp-dir.js";
import {
  buildRepositoryGraph,
  buildRepositoryGraphFromFiles,
  cancelRepoKnowledgeGraphRun,
  createRepoKnowledgeGraphEvaluationRun,
  createRepoKnowledgeGraphProfile,
  failRepoKnowledgeGraphRun,
  finishRepoKnowledgeGraphRun,
  isRepoKnowledgeGraphEnabled,
  queryRepositoryGraph,
  recordGraphQuery,
  REPOSITORY_KNOWLEDGE_GRAPH_ADAPTER_CONTROLLER_ID,
  REPOSITORY_KNOWLEDGE_GRAPH_REQUIRED_PRESERVATION_RULE_IDS,
  resolveRepoKnowledgeGraphFeatureFlag,
  type RepositoryGraphSourceFile,
} from "./repository-knowledge-graph-adapter.js";

async function withRepositoryGraphStateDir(run: () => Promise<void>): Promise<void> {
  const originalStateDir = process.env.OPENCLAW_STATE_DIR;
  await withTempDir({ prefix: "openclaw-sentraos-repo-graph-" }, async (stateDir) => {
    process.env.OPENCLAW_STATE_DIR = stateDir;
    resetTaskRegistryForTests({ persist: false });
    resetTaskFlowRegistryForTests({ persist: false });
    try {
      await run();
    } finally {
      resetTaskRegistryForTests({ persist: false });
      resetTaskFlowRegistryForTests({ persist: false });
      if (originalStateDir === undefined) {
        delete process.env.OPENCLAW_STATE_DIR;
      } else {
        process.env.OPENCLAW_STATE_DIR = originalStateDir;
      }
    }
  });
}

const approvedRoot = path.resolve("/tmp/openclaw-repository-graph-fixtures");
const fixtureFiles: readonly RepositoryGraphSourceFile[] = [
  {
    fileId: "task-runner",
    path: path.join(approvedRoot, "src", "workflow", "task-runner.ts"),
    content:
      "export interface TaskSpec { goal: string }\n" +
      "export class TaskRunner {\n" +
      "  runTask(spec: TaskSpec) { return spec.goal; }\n" +
      "}\n",
    updatedAt: 900,
  },
  {
    fileId: "workflow-index",
    path: path.join(approvedRoot, "src", "workflow", "index.ts"),
    content:
      "import { TaskRunner } from './task-runner';\n" +
      "export function createWorkflowRunner() {\n" +
      "  return new TaskRunner();\n" +
      "}\n",
    updatedAt: 910,
  },
  {
    fileId: "task-schema",
    path: path.join(approvedRoot, "schemas", "task.schema.json"),
    content: '{"title":"Task schema","type":"object","properties":{"goal":{"type":"string"}}}',
    updatedAt: 920,
  },
  {
    fileId: "operator-doc",
    path: path.join(approvedRoot, "docs", "workflow.md"),
    content: "# Workflow\n\nThe workflow runner is documented for local repository navigation.",
    updatedAt: 930,
  },
  {
    fileId: "sync-script",
    path: path.join(approvedRoot, "scripts", "sync-tasks.sh"),
    content: "#!/usr/bin/env bash\necho sync task metadata\n",
    updatedAt: 940,
  },
];

describe("SentraOS repository knowledge graph adapter", () => {
  it("keeps the repository graph adapter disabled by default with local-only limits", () => {
    expect(isRepoKnowledgeGraphEnabled()).toBe(false);
    expect(resolveRepoKnowledgeGraphFeatureFlag()).toEqual({
      enabled: false,
      defaultRuntime: "fixture",
      maxFileBytes: 250_000,
      maxFiles: 2_000,
      maxEdges: 20_000,
    });
    expect(
      createRepoKnowledgeGraphProfile({
        ownerKey: "agent:main:main",
        goal: "Evaluate repository graph navigation",
      }),
    ).toEqual({
      controllerId: REPOSITORY_KNOWLEDGE_GRAPH_ADAPTER_CONTROLLER_ID,
      policyVersion: "sentraos-repo-graph-policy-v1",
      ownerKey: "agent:main:main",
      goal: "Evaluate repository graph navigation",
      requesterOrigin: undefined,
      enabled: false,
      defaultRuntime: "fixture",
      maxFileBytes: 250_000,
      maxFiles: 2_000,
      maxEdges: 20_000,
    });
    expect(() =>
      createRepoKnowledgeGraphEvaluationRun({
        ownerKey: "agent:main:main",
        goal: "Evaluate repository graph navigation",
      }),
    ).toThrow("SentraOS repository knowledge graph adapter is disabled");
  });

  it("resolves explicit feature flag overrides", () => {
    expect(
      resolveRepoKnowledgeGraphFeatureFlag({
        sentraOsRepositoryKnowledgeGraph: {
          enabled: true,
          defaultRuntime: "graphify-compatible",
          maxFileBytes: 12_000,
          maxFiles: 25,
          maxEdges: 100,
        },
      }),
    ).toEqual({
      enabled: true,
      defaultRuntime: "graphify-compatible",
      maxFileBytes: 12_000,
      maxFiles: 25,
      maxEdges: 100,
    });
  });

  it("creates enabled repository graph runs as native OpenClaw managed TaskFlows", async () => {
    await withRepositoryGraphStateDir(async () => {
      const flow = createRepoKnowledgeGraphEvaluationRun({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Evaluate repository graph",
        runtime: "graphify-compatible",
        approvedRoots: [approvedRoot],
        requesterOrigin: {
          channel: "notifychat",
          to: "notifychat:repo-graph",
        },
        createdAt: 950,
      });

      expect(flow.controllerId).toBe(REPOSITORY_KNOWLEDGE_GRAPH_ADAPTER_CONTROLLER_ID);
      expect(flow.syncMode).toBe("managed");
      expect(flow.status).toBe("queued");
      expect(flow.currentStep).toBe("repository-knowledge-graph-evaluation-created");
      expect(flow.stateJson).toEqual({
        policyVersion: "sentraos-repo-graph-policy-v1",
        runtime: "graphify-compatible",
        mode: "local-repository-graph-evaluation",
        preservationRuleIds: REPOSITORY_KNOWLEDGE_GRAPH_REQUIRED_PRESERVATION_RULE_IDS,
        privacy: {
          localOnly: true,
          remoteTransfer: false,
          rawContentStoredInFlow: false,
          citationsContainFilePaths: true,
          approvedRoots: [approvedRoot],
        },
        files: [],
        nodes: [],
        edges: [],
        queries: [],
        benchmarks: [],
      });
      expect(getTaskFlowById(flow.flowId)?.controllerId).toBe(
        REPOSITORY_KNOWLEDGE_GRAPH_ADAPTER_CONTROLLER_ID,
      );
    });
  });

  it("builds repository graph nodes and edges from approved fixture files without raw content in flow state", async () => {
    await withRepositoryGraphStateDir(async () => {
      const flow = createRepoKnowledgeGraphEvaluationRun({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Build repository graph metadata",
        approvedRoots: [approvedRoot],
      });

      const { benchmark, update } = buildRepositoryGraph({
        flowId: flow.flowId,
        files: fixtureFiles,
        updatedAt: 960,
      });

      expect(update.applied).toBe(true);
      expect(benchmark.filesIndexed).toBe(5);
      expect(benchmark.nodes).toBeGreaterThan(5);
      expect(benchmark.edges).toBeGreaterThan(5);
      expect(benchmark.storageMode).toBe("in-memory-fixture");

      const stored = getTaskFlowById(flow.flowId);
      const storedState = JSON.stringify(stored?.stateJson);
      expect(stored?.currentStep).toBe("repository-knowledge-graph-built");
      expect(stored?.stateJson).toMatchObject({
        privacy: {
          localOnly: true,
          remoteTransfer: false,
          rawContentStoredInFlow: false,
          citationsContainFilePaths: true,
          approvedRoots: [approvedRoot],
        },
        files: expect.arrayContaining([
          expect.objectContaining({
            fileId: "task-runner",
            path: path.join(approvedRoot, "src", "workflow", "task-runner.ts"),
            nodeType: "file",
            language: "typescript",
            byteLength: expect.any(Number),
            checksum: expect.any(String),
            symbolCount: expect.any(Number),
          }),
          expect.objectContaining({
            fileId: "task-schema",
            nodeType: "schema",
          }),
          expect.objectContaining({
            fileId: "operator-doc",
            nodeType: "doc",
          }),
          expect.objectContaining({
            fileId: "sync-script",
            nodeType: "script",
          }),
        ]),
        nodes: expect.arrayContaining([
          expect.objectContaining({ name: "TaskRunner", nodeType: "symbol", symbolKind: "class" }),
          expect.objectContaining({
            name: "createWorkflowRunner",
            nodeType: "symbol",
            symbolKind: "function",
          }),
        ]),
        edges: expect.arrayContaining([
          expect.objectContaining({ edgeType: "imports" }),
          expect.objectContaining({ edgeType: "defines" }),
          expect.objectContaining({ edgeType: "contains" }),
        ]),
      });
      expect(storedState).not.toContain("return spec.goal");
      expect(storedState).not.toContain("local repository navigation");
    });
  });

  it("rejects repository files outside approved roots and enforces per-file byte limits", () => {
    expect(() =>
      buildRepositoryGraphFromFiles({
        files: [
          {
            fileId: "outside-root",
            path: "/tmp/unapproved/private.ts",
            content: "export const secret = true;",
          },
        ],
        approvedRoots: [approvedRoot],
      }),
    ).toThrow("outside approved roots");

    expect(() =>
      buildRepositoryGraphFromFiles({
        files: fixtureFiles,
        approvedRoots: [approvedRoot],
        maxFileBytes: 10,
      }),
    ).toThrow("file byte limit exceeded");
  });

  it("answers code-location questions with source-file citations and records benchmark metadata", async () => {
    await withRepositoryGraphStateDir(async () => {
      const flow = createRepoKnowledgeGraphEvaluationRun({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Query repository graph",
        approvedRoots: [approvedRoot],
      });
      buildRepositoryGraph({
        flowId: flow.flowId,
        files: fixtureFiles,
        updatedAt: 970,
      });

      const { result, update } = recordGraphQuery({
        flowId: flow.flowId,
        query: "where is TaskRunner workflow runner defined",
        maxResults: 3,
        updatedAt: 980,
      });

      expect(update.applied).toBe(true);
      expect(result.answer).toContain("Repository graph found");
      expect(result.totalMatches).toBeGreaterThan(0);
      expect(result.citations.length).toBeGreaterThan(0);
      expect(result.citations.length).toBeLessThanOrEqual(3);
      expect(result.citations[0]).toMatchObject({
        path: expect.stringContaining(approvedRoot),
        nodeId: expect.any(String),
        nodeType: expect.any(String),
        reason: expect.any(String),
        score: expect.any(Number),
      });
      expect(result.citations.some((citation) => citation.path.endsWith("task-runner.ts"))).toBe(
        true,
      );
      expect(result.privacy).toMatchObject({
        localOnly: true,
        remoteTransfer: false,
        rawContentStoredInFlow: false,
        citationsContainFilePaths: true,
        approvedRoots: [approvedRoot],
      });
      expect(getTaskFlowById(flow.flowId)?.stateJson).toMatchObject({
        queries: [
          {
            query: "where is TaskRunner workflow runner defined",
            totalMatches: expect.any(Number),
          },
        ],
        benchmarks: expect.arrayContaining([
          expect.objectContaining({ storageMode: "local-adapter-metadata", queriesEvaluated: 1 }),
        ]),
      });
    });
  });

  it("supports direct fixture graph queries without creating a persistent graph", () => {
    const result = queryRepositoryGraph({
      files: fixtureFiles,
      approvedRoots: [approvedRoot],
      query: "workflow runner documentation",
      maxResults: 2,
      measuredAt: 990,
    });

    expect(result.createdAt).toBe(990);
    expect(result.citations.length).toBeGreaterThan(0);
    expect(result.citations.length).toBeLessThanOrEqual(2);
    expect(result.citations.every((citation) => citation.path.startsWith(approvedRoot))).toBe(true);
    expect(result.privacy.remoteTransfer).toBe(false);
  });

  it("finishes, fails, and cancels runs through OpenClaw native TaskFlow lifecycle helpers", async () => {
    await withRepositoryGraphStateDir(async () => {
      const finishFlow = createRepoKnowledgeGraphEvaluationRun({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Finish repository graph evaluation",
        approvedRoots: [approvedRoot],
      });
      const finished = finishRepoKnowledgeGraphRun({
        flowId: finishFlow.flowId,
        endedAt: 1_000,
      });
      expect(finished.applied).toBe(true);
      expect(getTaskFlowById(finishFlow.flowId)?.status).toBe("succeeded");

      const failFlow = createRepoKnowledgeGraphEvaluationRun({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Fail repository graph evaluation",
        approvedRoots: [approvedRoot],
      });
      const failed = failRepoKnowledgeGraphRun({
        flowId: failFlow.flowId,
        error: "fixture graph build failed",
        endedAt: 1_010,
      });
      expect(failed.applied).toBe(true);
      expect(getTaskFlowById(failFlow.flowId)?.status).toBe("failed");

      const cancelFlow = createRepoKnowledgeGraphEvaluationRun({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Cancel repository graph evaluation",
        approvedRoots: [approvedRoot],
      });
      const cancelled = await cancelRepoKnowledgeGraphRun({
        cfg: {} as never,
        flowId: cancelFlow.flowId,
      });
      expect(cancelled.found).toBe(true);
      expect(cancelled.cancelled).toBe(true);
      expect(getTaskFlowById(cancelFlow.flowId)?.status).toBe("cancelled");
    });
  });
});
