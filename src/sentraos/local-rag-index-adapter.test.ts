import path from "node:path";
import { getTaskFlowById, resetTaskFlowRegistryForTests } from "../tasks/task-flow-registry.js";
import { resetTaskRegistryForTests } from "../tasks/task-registry.js";
import {
  buildLocalRagIndexFromDocuments,
  cancelLocalRagIndexEvaluationRun,
  createLocalRagIndexAdapterProfile,
  createLocalRagIndexEvaluationRun,
  finishLocalRagIndexEvaluationRun,
  indexLocalRagDocuments,
  isLocalRagIndexAdapterEnabled,
  LOCAL_RAG_INDEX_ADAPTER_CONTROLLER_ID,
  LOCAL_RAG_REQUIRED_PRESERVATION_RULE_IDS,
  queryLocalRagDocuments,
  recordLocalRagQuery,
  resolveLocalRagIndexFeatureFlag,
  type LocalRagDocument,
} from "./local-rag-index-adapter.js";

async function withLocalRagStateDir(run: () => Promise<void>): Promise<void> {
  await withStateDirEnv("openclaw-sentraos-local-rag-", async () => {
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

const approvedRoot = path.resolve("/tmp/openclaw-private-rag-fixtures");
const fixtureDocuments: readonly LocalRagDocument[] = [
  {
    documentId: "strategy-notes",
    path: path.join(approvedRoot, "strategy-notes.md"),
    title: "Strategy Notes",
    content:
      "OpenClaw private desktop RAG keeps local notes inside approved roots. " +
      "Citations should identify document offsets without storing raw document bodies in TaskFlow state.",
    updatedAt: 700,
  },
  {
    documentId: "meeting-summary",
    path: path.join(approvedRoot, "meeting-summary.md"),
    title: "Meeting Summary",
    content:
      "The local index adapter records benchmark metadata and must not upload memory contents. " +
      "Private retrieval needs traceable citations for every answer.",
    updatedAt: 710,
  },
];

describe("SentraOS local RAG index adapter", () => {
  it("keeps the local RAG index adapter disabled by default with local-only limits", () => {
    expect(isLocalRagIndexAdapterEnabled()).toBe(false);
    expect(resolveLocalRagIndexFeatureFlag()).toEqual({
      enabled: false,
      defaultRuntime: "fixture",
      maxIndexedBytes: 2_000_000,
      maxSnippetChars: 500,
      maxResults: 5,
    });
    expect(
      createLocalRagIndexAdapterProfile({
        ownerKey: "agent:main:main",
        goal: "Evaluate private desktop RAG indexing",
      }),
    ).toEqual({
      controllerId: LOCAL_RAG_INDEX_ADAPTER_CONTROLLER_ID,
      policyVersion: "sentraos-local-rag-policy-v1",
      ownerKey: "agent:main:main",
      goal: "Evaluate private desktop RAG indexing",
      requesterOrigin: undefined,
      enabled: false,
      defaultRuntime: "fixture",
      maxIndexedBytes: 2_000_000,
      maxSnippetChars: 500,
      maxResults: 5,
    });
    expect(() =>
      createLocalRagIndexEvaluationRun({
        ownerKey: "agent:main:main",
        goal: "Evaluate private desktop RAG indexing",
      }),
    ).toThrow("SentraOS local RAG index adapter is disabled");
  });

  it("creates enabled local RAG evaluation runs as native OpenClaw managed TaskFlows", async () => {
    await withLocalRagStateDir(async () => {
      const flow = createLocalRagIndexEvaluationRun({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Evaluate local private RAG",
        runtime: "leann-compatible",
        approvedRoots: [approvedRoot],
        requesterOrigin: {
          channel: "notifychat",
          to: "notifychat:local-rag",
        },
        createdAt: 720,
      });

      expect(flow.controllerId).toBe(LOCAL_RAG_INDEX_ADAPTER_CONTROLLER_ID);
      expect(flow.syncMode).toBe("managed");
      expect(flow.status).toBe("queued");
      expect(flow.currentStep).toBe("local-rag-index-evaluation-created");
      expect(flow.stateJson).toEqual({
        policyVersion: "sentraos-local-rag-policy-v1",
        runtime: "leann-compatible",
        mode: "local-index-evaluation",
        preservationRuleIds: LOCAL_RAG_REQUIRED_PRESERVATION_RULE_IDS,
        privacy: {
          localOnly: true,
          remoteTransfer: false,
          rawContentStoredInFlow: false,
          citationsContainSnippets: true,
          approvedRoots: [approvedRoot],
        },
        documents: [],
        chunks: [],
        queries: [],
        benchmarks: [],
      });
      expect(getTaskFlowById(flow.flowId)?.controllerId).toBe(
        LOCAL_RAG_INDEX_ADAPTER_CONTROLLER_ID,
      );
    });
  });

  it("indexes only approved local documents and stores metadata without raw document bodies", async () => {
    await withLocalRagStateDir(async () => {
      const flow = createLocalRagIndexEvaluationRun({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Build local private RAG metadata",
        approvedRoots: [approvedRoot],
      });

      const { benchmark, update } = indexLocalRagDocuments({
        flowId: flow.flowId,
        documents: fixtureDocuments,
        chunkSize: 90,
        chunkOverlap: 10,
        updatedAt: 730,
      });

      expect(update.applied).toBe(true);
      expect(benchmark.documentsIndexed).toBe(2);
      expect(benchmark.totalChunks).toBeGreaterThan(1);
      expect(benchmark.storageMode).toBe("in-memory-fixture");

      const stored = getTaskFlowById(flow.flowId);
      const storedState = JSON.stringify(stored?.stateJson);
      expect(stored?.currentStep).toBe("local-rag-index-built");
      expect(stored?.stateJson).toMatchObject({
        privacy: {
          localOnly: true,
          remoteTransfer: false,
          rawContentStoredInFlow: false,
          approvedRoots: [approvedRoot],
        },
        documents: [
          {
            documentId: "strategy-notes",
            path: path.join(approvedRoot, "strategy-notes.md"),
            title: "Strategy Notes",
            byteLength: expect.any(Number),
            checksum: expect.any(String),
          },
          {
            documentId: "meeting-summary",
            path: path.join(approvedRoot, "meeting-summary.md"),
            title: "Meeting Summary",
            byteLength: expect.any(Number),
            checksum: expect.any(String),
          },
        ],
      });
      expect(storedState).not.toContain("OpenClaw private desktop RAG keeps local notes");
      expect(storedState).not.toContain("The local index adapter records benchmark metadata");
    });
  });

  it("rejects documents outside approved roots and enforces local byte limits", () => {
    expect(() =>
      buildLocalRagIndexFromDocuments({
        documents: [
          {
            documentId: "outside-root",
            path: "/tmp/unapproved/private.md",
            content: "secret outside approved roots",
          },
        ],
        approvedRoots: [approvedRoot],
      }),
    ).toThrow("outside approved roots");

    expect(() =>
      buildLocalRagIndexFromDocuments({
        documents: fixtureDocuments,
        approvedRoots: [approvedRoot],
        maxIndexedBytes: 10,
      }),
    ).toThrow("byte limit exceeded");
  });

  it("returns traceable citations and records query benchmark metadata in native flow state", async () => {
    await withLocalRagStateDir(async () => {
      const flow = createLocalRagIndexEvaluationRun({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Query local private RAG",
        approvedRoots: [approvedRoot],
      });
      indexLocalRagDocuments({
        flowId: flow.flowId,
        documents: fixtureDocuments,
        chunkSize: 120,
        chunkOverlap: 20,
        updatedAt: 740,
      });

      const { result, update } = recordLocalRagQuery({
        flowId: flow.flowId,
        documents: fixtureDocuments,
        query: "traceable citations private retrieval",
        maxResults: 2,
        maxSnippetChars: 80,
        updatedAt: 750,
      });

      expect(update.applied).toBe(true);
      expect(result.totalMatches).toBeGreaterThan(0);
      expect(result.citations.length).toBeGreaterThan(0);
      expect(result.citations.length).toBeLessThanOrEqual(2);
      expect(result.citations[0]).toMatchObject({
        documentId: expect.any(String),
        path: expect.stringContaining(approvedRoot),
        chunkId: expect.any(String),
        startOffset: expect.any(Number),
        endOffset: expect.any(Number),
        snippet: expect.any(String),
        score: expect.any(Number),
      });
      expect(result.citations[0]?.snippet.length ?? 0).toBeLessThanOrEqual(80);
      expect(result.privacy).toMatchObject({
        localOnly: true,
        remoteTransfer: false,
        rawContentStoredInFlow: false,
        approvedRoots: [approvedRoot],
      });
      expect(getTaskFlowById(flow.flowId)?.stateJson).toMatchObject({
        queries: [
          {
            query: "traceable citations private retrieval",
            totalMatches: expect.any(Number),
          },
        ],
        benchmarks: expect.arrayContaining([
          expect.objectContaining({ storageMode: "local-adapter-metadata", queriesEvaluated: 1 }),
        ]),
      });
    });
  });

  it("supports direct fixture queries without creating a parallel persistent index", () => {
    const result = queryLocalRagDocuments({
      documents: fixtureDocuments,
      approvedRoots: [approvedRoot],
      query: "benchmark metadata upload memory",
      maxResults: 1,
      maxSnippetChars: 60,
      measuredAt: 760,
    });

    expect(result.createdAt).toBe(760);
    expect(result.citations).toHaveLength(1);
    expect(result.citations[0]?.snippet.length ?? 0).toBeLessThanOrEqual(60);
    expect(result.privacy.remoteTransfer).toBe(false);
  });

  it("finishes and cancels evaluation runs through OpenClaw native TaskFlow lifecycle helpers", async () => {
    await withLocalRagStateDir(async () => {
      const finishFlow = createLocalRagIndexEvaluationRun({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Finish local RAG evaluation",
        approvedRoots: [approvedRoot],
      });
      const finished = finishLocalRagIndexEvaluationRun({
        flowId: finishFlow.flowId,
        endedAt: 780,
      });
      expect(finished.applied).toBe(true);
      expect(getTaskFlowById(finishFlow.flowId)?.status).toBe("succeeded");

      const cancelFlow = createLocalRagIndexEvaluationRun({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Cancel local RAG evaluation",
        approvedRoots: [approvedRoot],
      });
      const cancelled = await cancelLocalRagIndexEvaluationRun({
        cfg: {} as never,
        flowId: cancelFlow.flowId,
      });
      expect(cancelled.found).toBe(true);
      expect(cancelled.cancelled).toBe(true);
      expect(getTaskFlowById(cancelFlow.flowId)?.status).toBe("cancelled");
    });
  });
});
