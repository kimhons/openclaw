import path from "node:path";
import type { AgentDefaultsConfig } from "../config/types.agent-defaults.js";
import type { OpenClawConfig } from "../config/types.openclaw.js";
import { cancelFlowById } from "../tasks/task-executor.js";
import {
  createManagedTaskFlow,
  failFlow,
  finishFlow,
  getTaskFlowById,
  updateFlowRecordByIdExpectedRevision,
} from "../tasks/task-flow-registry.js";
import type { JsonValue, TaskFlowRecord } from "../tasks/task-flow-registry.types.js";
import type { TaskNotifyPolicy } from "../tasks/task-registry.types.js";

export const LOCAL_RAG_INDEX_ADAPTER_CONTROLLER_ID = "sentraos/local-rag-index-adapter" as const;

export const LOCAL_RAG_INDEX_ADAPTER_POLICY_VERSION = "sentraos-local-rag-policy-v1" as const;

export const LOCAL_RAG_REQUIRED_PRESERVATION_RULE_IDS = [
  "preserve-agent-runtime",
  "preserve-task-ledger",
  "preserve-file-access-boundary",
  "preserve-memory-boundary",
  "preserve-secret-boundary",
  "preserve-local-data-boundary",
  "preserve-citation-traceability",
] as const;

export type LocalRagIndexRuntime = "fixture" | "builtin-local" | "leann-compatible";

export type LocalRagIndexFeatureFlag = {
  enabled: boolean;
  defaultRuntime: LocalRagIndexRuntime;
  maxIndexedBytes: number;
  maxSnippetChars: number;
  maxResults: number;
};

type LocalRagIndexFeatureFlagConfig = NonNullable<
  NonNullable<AgentDefaultsConfig["experimental"]>["sentraOsLocalRagIndexAdapter"]
>;

export type LocalRagIndexAdapterProfile = {
  readonly controllerId: typeof LOCAL_RAG_INDEX_ADAPTER_CONTROLLER_ID;
  readonly policyVersion: typeof LOCAL_RAG_INDEX_ADAPTER_POLICY_VERSION;
  readonly ownerKey: string;
  readonly goal: string;
  readonly requesterOrigin?: TaskFlowRecord["requesterOrigin"];
  readonly enabled: boolean;
  readonly defaultRuntime: LocalRagIndexRuntime;
  readonly maxIndexedBytes: number;
  readonly maxSnippetChars: number;
  readonly maxResults: number;
};

export type LocalRagDocument = {
  readonly documentId: string;
  readonly path: string;
  readonly title?: string;
  readonly content: string;
  readonly updatedAt?: number;
};

export type LocalRagIndexedDocumentMetadata = {
  readonly documentId: string;
  readonly path: string;
  readonly title?: string;
  readonly byteLength: number;
  readonly charLength: number;
  readonly chunkCount: number;
  readonly checksum: string;
  readonly updatedAt?: number;
};

export type LocalRagChunkMetadata = {
  readonly chunkId: string;
  readonly documentId: string;
  readonly path: string;
  readonly startOffset: number;
  readonly endOffset: number;
  readonly tokenCount: number;
};

export type LocalRagCitation = {
  readonly documentId: string;
  readonly path: string;
  readonly title?: string;
  readonly chunkId: string;
  readonly startOffset: number;
  readonly endOffset: number;
  readonly snippet: string;
  readonly score: number;
};

export type LocalRagQueryResult = {
  readonly query: string;
  readonly citations: readonly LocalRagCitation[];
  readonly totalMatches: number;
  readonly latencyMs: number;
  readonly privacy: LocalRagPrivacyBoundary;
  readonly createdAt: number;
};

export type LocalRagBenchmark = {
  readonly documentsIndexed: number;
  readonly totalBytes: number;
  readonly totalChunks: number;
  readonly indexedTerms: number;
  readonly indexBuildLatencyMs: number;
  readonly queriesEvaluated: number;
  readonly averageQueryLatencyMs: number;
  readonly estimatedIndexBytes: number;
  readonly storageMode: "in-memory-fixture" | "local-adapter-metadata";
  readonly measuredAt: number;
};

export type LocalRagPrivacyBoundary = {
  readonly localOnly: true;
  readonly remoteTransfer: false;
  readonly rawContentStoredInFlow: false;
  readonly citationsContainSnippets: true;
  readonly approvedRoots: readonly string[];
};

export type LocalRagIndexAdapterRunState = {
  readonly policyVersion: typeof LOCAL_RAG_INDEX_ADAPTER_POLICY_VERSION;
  readonly runtime: LocalRagIndexRuntime;
  readonly mode: "fixture-index-evaluation" | "local-index-evaluation";
  readonly preservationRuleIds: readonly (typeof LOCAL_RAG_REQUIRED_PRESERVATION_RULE_IDS)[number][];
  readonly privacy: LocalRagPrivacyBoundary;
  readonly documents: readonly LocalRagIndexedDocumentMetadata[];
  readonly chunks: readonly LocalRagChunkMetadata[];
  readonly queries: readonly LocalRagQueryResult[];
  readonly benchmarks: readonly LocalRagBenchmark[];
};

export type CreateLocalRagIndexEvaluationRunParams = {
  ownerKey: string;
  goal: string;
  requesterOrigin?: TaskFlowRecord["requesterOrigin"];
  notifyPolicy?: TaskNotifyPolicy;
  runtime?: LocalRagIndexRuntime;
  currentStep?: string | null;
  approvedRoots?: readonly string[];
  createdAt?: number;
  enabled?: boolean;
  experimental?: AgentDefaultsConfig["experimental"];
};

export type IndexLocalRagDocumentsParams = {
  flowId: string;
  expectedRevision?: number;
  documents: readonly LocalRagDocument[];
  approvedRoots?: readonly string[];
  maxIndexedBytes?: number;
  chunkSize?: number;
  chunkOverlap?: number;
  updatedAt?: number;
};

export type QueryLocalRagIndexParams = {
  flowId: string;
  expectedRevision?: number;
  query: string;
  maxResults?: number;
  maxSnippetChars?: number;
  updatedAt?: number;
};

type LocalRagInMemoryChunk = LocalRagChunkMetadata & {
  readonly title?: string;
  readonly content: string;
  readonly terms: readonly string[];
};

type LocalRagBuiltIndex = {
  readonly documents: readonly LocalRagIndexedDocumentMetadata[];
  readonly chunks: readonly LocalRagInMemoryChunk[];
  readonly benchmark: LocalRagBenchmark;
};

const DEFAULT_MAX_INDEXED_BYTES = 2_000_000;
const DEFAULT_MAX_SNIPPET_CHARS = 500;
const DEFAULT_MAX_RESULTS = 5;
const DEFAULT_CHUNK_SIZE = 1_200;
const DEFAULT_CHUNK_OVERLAP = 160;

export function isLocalRagIndexAdapterEnabled(
  experimental?: AgentDefaultsConfig["experimental"],
): boolean {
  return experimental?.sentraOsLocalRagIndexAdapter?.enabled === true;
}

export function resolveLocalRagIndexFeatureFlag(
  experimental?: AgentDefaultsConfig["experimental"],
): LocalRagIndexFeatureFlag {
  const config: Partial<LocalRagIndexFeatureFlagConfig> =
    experimental?.sentraOsLocalRagIndexAdapter ?? {};
  return {
    enabled: isLocalRagIndexAdapterEnabled(experimental),
    defaultRuntime: isLocalRagIndexRuntime(config.defaultRuntime)
      ? config.defaultRuntime
      : "fixture",
    maxIndexedBytes: positiveIntegerOr(config.maxIndexedBytes, DEFAULT_MAX_INDEXED_BYTES),
    maxSnippetChars: positiveIntegerOr(config.maxSnippetChars, DEFAULT_MAX_SNIPPET_CHARS),
    maxResults: positiveIntegerOr(config.maxResults, DEFAULT_MAX_RESULTS),
  };
}

export function createLocalRagIndexAdapterProfile(params: {
  ownerKey: string;
  goal: string;
  requesterOrigin?: TaskFlowRecord["requesterOrigin"];
  experimental?: AgentDefaultsConfig["experimental"];
  enabled?: boolean;
  defaultRuntime?: LocalRagIndexRuntime;
  maxIndexedBytes?: number;
  maxSnippetChars?: number;
  maxResults?: number;
}): LocalRagIndexAdapterProfile {
  const flag = resolveLocalRagIndexFeatureFlag(params.experimental);
  return {
    controllerId: LOCAL_RAG_INDEX_ADAPTER_CONTROLLER_ID,
    policyVersion: LOCAL_RAG_INDEX_ADAPTER_POLICY_VERSION,
    ownerKey: params.ownerKey,
    goal: params.goal,
    requesterOrigin: params.requesterOrigin,
    enabled: params.enabled ?? flag.enabled,
    defaultRuntime: params.defaultRuntime ?? flag.defaultRuntime,
    maxIndexedBytes: params.maxIndexedBytes ?? flag.maxIndexedBytes,
    maxSnippetChars: params.maxSnippetChars ?? flag.maxSnippetChars,
    maxResults: params.maxResults ?? flag.maxResults,
  };
}

export function createLocalRagIndexEvaluationRun(
  params: CreateLocalRagIndexEvaluationRunParams,
): TaskFlowRecord {
  const flag = resolveLocalRagIndexFeatureFlag(params.experimental);
  const enabled = params.enabled ?? flag.enabled;
  if (!enabled) {
    throw new Error(
      "SentraOS local RAG index adapter is disabled. Enable agents.defaults.experimental.sentraOsLocalRagIndexAdapter.enabled before creating index evaluation runs.",
    );
  }

  const runtime = params.runtime ?? flag.defaultRuntime;
  const approvedRoots = normalizeApprovedRoots(params.approvedRoots ?? []);
  const state = buildInitialLocalRagState({ runtime, approvedRoots });

  return createManagedTaskFlow({
    ownerKey: params.ownerKey,
    controllerId: LOCAL_RAG_INDEX_ADAPTER_CONTROLLER_ID,
    goal: params.goal,
    requesterOrigin: params.requesterOrigin,
    notifyPolicy: params.notifyPolicy,
    currentStep: params.currentStep ?? "local-rag-index-evaluation-created",
    stateJson: stateToJsonValue(state),
    createdAt: params.createdAt,
  });
}

export function indexLocalRagDocuments(params: IndexLocalRagDocumentsParams): {
  benchmark: LocalRagBenchmark;
  update: ReturnType<typeof updateFlowRecordByIdExpectedRevision>;
} {
  const flow = requireLocalRagIndexFlow(params.flowId);
  const state = readLocalRagIndexState(flow);
  const approvedRoots = normalizeApprovedRoots(params.approvedRoots ?? state.privacy.approvedRoots);
  const built = buildLocalRagIndexFromDocuments({
    documents: params.documents,
    approvedRoots,
    maxIndexedBytes: params.maxIndexedBytes ?? DEFAULT_MAX_INDEXED_BYTES,
    chunkSize: params.chunkSize ?? DEFAULT_CHUNK_SIZE,
    chunkOverlap: params.chunkOverlap ?? DEFAULT_CHUNK_OVERLAP,
    measuredAt: params.updatedAt,
  });
  const nextState: LocalRagIndexAdapterRunState = {
    ...state,
    privacy: buildPrivacyBoundary(approvedRoots),
    documents: built.documents,
    chunks: built.chunks.map(
      ({ content: _content, terms: _terms, title: _title, ...chunk }) => chunk,
    ),
    benchmarks: [...state.benchmarks, built.benchmark],
  };

  const update = updateFlowRecordByIdExpectedRevision({
    flowId: flow.flowId,
    expectedRevision: params.expectedRevision ?? flow.revision,
    patch: {
      currentStep: "local-rag-index-built",
      stateJson: stateToJsonValue(nextState),
      updatedAt: params.updatedAt,
    },
  });

  return { benchmark: built.benchmark, update };
}

export function queryLocalRagDocuments(params: {
  documents: readonly LocalRagDocument[];
  approvedRoots: readonly string[];
  query: string;
  maxResults?: number;
  maxSnippetChars?: number;
  maxIndexedBytes?: number;
  measuredAt?: number;
}): LocalRagQueryResult {
  const startedAt = Date.now();
  const approvedRoots = normalizeApprovedRoots(params.approvedRoots);
  const built = buildLocalRagIndexFromDocuments({
    documents: params.documents,
    approvedRoots,
    maxIndexedBytes: params.maxIndexedBytes ?? DEFAULT_MAX_INDEXED_BYTES,
    measuredAt: params.measuredAt,
  });
  return searchBuiltLocalRagIndex({
    built,
    query: params.query,
    maxResults: params.maxResults ?? DEFAULT_MAX_RESULTS,
    maxSnippetChars: params.maxSnippetChars ?? DEFAULT_MAX_SNIPPET_CHARS,
    approvedRoots,
    startedAt,
    createdAt: params.measuredAt,
  });
}

export function recordLocalRagQuery(
  params: QueryLocalRagIndexParams & {
    documents: readonly LocalRagDocument[];
  },
): {
  result: LocalRagQueryResult;
  update: ReturnType<typeof updateFlowRecordByIdExpectedRevision>;
} {
  const flow = requireLocalRagIndexFlow(params.flowId);
  const state = readLocalRagIndexState(flow);
  const result = queryLocalRagDocuments({
    documents: params.documents,
    approvedRoots: state.privacy.approvedRoots,
    query: params.query,
    maxResults: params.maxResults,
    maxSnippetChars: params.maxSnippetChars,
    measuredAt: params.updatedAt,
  });
  const nextState: LocalRagIndexAdapterRunState = {
    ...state,
    queries: [...state.queries, result],
    benchmarks: [
      ...state.benchmarks,
      buildQueryBenchmarkFromState(state, result, params.updatedAt),
    ],
  };
  const update = updateFlowRecordByIdExpectedRevision({
    flowId: flow.flowId,
    expectedRevision: params.expectedRevision ?? flow.revision,
    patch: {
      currentStep: "local-rag-query-evaluated",
      stateJson: stateToJsonValue(nextState),
      updatedAt: params.updatedAt,
    },
  });
  return { result, update };
}

export function finishLocalRagIndexEvaluationRun(params: {
  flowId: string;
  expectedRevision?: number;
  currentStep?: string | null;
  endedAt?: number;
  updatedAt?: number;
}) {
  const flow = requireLocalRagIndexFlow(params.flowId);
  return finishFlow({
    flowId: flow.flowId,
    expectedRevision: params.expectedRevision ?? flow.revision,
    currentStep: params.currentStep ?? "local-rag-index-evaluation-complete",
    stateJson: flow.stateJson,
    updatedAt: params.updatedAt ?? params.endedAt,
    endedAt: params.endedAt ?? params.updatedAt ?? Date.now(),
  });
}

export function failLocalRagIndexEvaluationRun(params: {
  flowId: string;
  expectedRevision?: number;
  error?: string;
  blockedSummary?: string | null;
  endedAt?: number;
  updatedAt?: number;
}) {
  const flow = requireLocalRagIndexFlow(params.flowId);
  return failFlow({
    flowId: flow.flowId,
    expectedRevision: params.expectedRevision ?? flow.revision,
    currentStep: "local-rag-index-evaluation-failed",
    stateJson: flow.stateJson,
    blockedSummary: params.blockedSummary ?? params.error ?? null,
    updatedAt: params.updatedAt ?? params.endedAt,
    endedAt: params.endedAt ?? params.updatedAt ?? Date.now(),
  });
}

export async function cancelLocalRagIndexEvaluationRun(params: {
  cfg: OpenClawConfig;
  flowId: string;
}): Promise<Awaited<ReturnType<typeof cancelFlowById>>> {
  requireLocalRagIndexFlow(params.flowId);
  return cancelFlowById({ cfg: params.cfg, flowId: params.flowId });
}

export function buildLocalRagIndexFromDocuments(params: {
  documents: readonly LocalRagDocument[];
  approvedRoots: readonly string[];
  maxIndexedBytes?: number;
  chunkSize?: number;
  chunkOverlap?: number;
  measuredAt?: number;
}): LocalRagBuiltIndex {
  const startedAt = Date.now();
  const approvedRoots = normalizeApprovedRoots(params.approvedRoots);
  if (approvedRoots.length === 0) {
    throw new Error("Local RAG indexing requires at least one approved local root.");
  }
  const maxIndexedBytes = positiveIntegerOr(params.maxIndexedBytes, DEFAULT_MAX_INDEXED_BYTES);
  const chunkSize = positiveIntegerOr(params.chunkSize, DEFAULT_CHUNK_SIZE);
  const chunkOverlap = Math.min(
    positiveIntegerOr(params.chunkOverlap, DEFAULT_CHUNK_OVERLAP),
    chunkSize - 1,
  );

  let totalBytes = 0;
  const documents: LocalRagIndexedDocumentMetadata[] = [];
  const chunks: LocalRagInMemoryChunk[] = [];
  const terms = new Set<string>();

  for (const document of dedupeDocuments(params.documents)) {
    const normalizedPath = normalizeDocumentPath(document.path);
    assertPathWithinApprovedRoots(normalizedPath, approvedRoots);
    const byteLength = Buffer.byteLength(document.content, "utf8");
    if (totalBytes + byteLength > maxIndexedBytes) {
      throw new Error(
        `Local RAG index byte limit exceeded for ${normalizedPath}. Increase maxIndexedBytes only after confirming local privacy and storage constraints.`,
      );
    }
    totalBytes += byteLength;
    const docChunks = chunkDocument(document, normalizedPath, chunkSize, chunkOverlap);
    for (const chunk of docChunks) {
      for (const term of chunk.terms) {
        terms.add(term);
      }
      chunks.push(chunk);
    }
    documents.push({
      documentId: document.documentId.trim() || normalizedPath,
      path: normalizedPath,
      ...(document.title?.trim() ? { title: document.title.trim() } : {}),
      byteLength,
      charLength: document.content.length,
      chunkCount: docChunks.length,
      checksum: checksumText(document.content),
      ...(document.updatedAt !== undefined ? { updatedAt: document.updatedAt } : {}),
    });
  }

  return {
    documents,
    chunks,
    benchmark: {
      documentsIndexed: documents.length,
      totalBytes,
      totalChunks: chunks.length,
      indexedTerms: terms.size,
      indexBuildLatencyMs: Math.max(0, Date.now() - startedAt),
      queriesEvaluated: 0,
      averageQueryLatencyMs: 0,
      estimatedIndexBytes: estimateIndexBytes(documents, chunks, terms.size),
      storageMode: "in-memory-fixture",
      measuredAt: params.measuredAt ?? Date.now(),
    },
  };
}

function searchBuiltLocalRagIndex(params: {
  built: LocalRagBuiltIndex;
  query: string;
  maxResults: number;
  maxSnippetChars: number;
  approvedRoots: readonly string[];
  startedAt: number;
  createdAt?: number;
}): LocalRagQueryResult {
  const query = params.query.trim();
  const queryTerms = tokenize(query);
  const scored = params.built.chunks
    .map((chunk) => ({ chunk, score: scoreChunk(chunk.terms, queryTerms) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.chunk.path.localeCompare(b.chunk.path));
  const citations = scored.slice(0, Math.max(0, params.maxResults)).map(({ chunk, score }) => ({
    documentId: chunk.documentId,
    path: chunk.path,
    ...(chunk.title ? { title: chunk.title } : {}),
    chunkId: chunk.chunkId,
    startOffset: chunk.startOffset,
    endOffset: chunk.endOffset,
    snippet: trimSnippet(chunk.content, params.maxSnippetChars),
    score,
  }));
  return {
    query,
    citations,
    totalMatches: scored.length,
    latencyMs: Math.max(0, Date.now() - params.startedAt),
    privacy: buildPrivacyBoundary(params.approvedRoots),
    createdAt: params.createdAt ?? Date.now(),
  };
}

function requireLocalRagIndexFlow(flowId: string): TaskFlowRecord {
  const flow = getTaskFlowById(flowId);
  if (!flow) {
    throw new Error("Local RAG index evaluation run not found.");
  }
  if (flow.controllerId !== LOCAL_RAG_INDEX_ADAPTER_CONTROLLER_ID) {
    throw new Error("TaskFlow is not managed by the local RAG index adapter.");
  }
  return flow;
}

function buildInitialLocalRagState(params: {
  runtime: LocalRagIndexRuntime;
  approvedRoots: readonly string[];
}): LocalRagIndexAdapterRunState {
  return {
    policyVersion: LOCAL_RAG_INDEX_ADAPTER_POLICY_VERSION,
    runtime: params.runtime,
    mode: params.runtime === "fixture" ? "fixture-index-evaluation" : "local-index-evaluation",
    preservationRuleIds: LOCAL_RAG_REQUIRED_PRESERVATION_RULE_IDS,
    privacy: buildPrivacyBoundary(params.approvedRoots),
    documents: [],
    chunks: [],
    queries: [],
    benchmarks: [],
  };
}

function readLocalRagIndexState(flow: TaskFlowRecord): LocalRagIndexAdapterRunState {
  const state = flow.stateJson as Partial<LocalRagIndexAdapterRunState> | undefined;
  const runtime = isLocalRagIndexRuntime(state?.runtime) ? state.runtime : "fixture";
  const approvedRoots = Array.isArray(state?.privacy?.approvedRoots)
    ? normalizeApprovedRoots(state.privacy.approvedRoots)
    : [];
  return {
    policyVersion: LOCAL_RAG_INDEX_ADAPTER_POLICY_VERSION,
    runtime,
    mode: runtime === "fixture" ? "fixture-index-evaluation" : "local-index-evaluation",
    preservationRuleIds: LOCAL_RAG_REQUIRED_PRESERVATION_RULE_IDS,
    privacy: buildPrivacyBoundary(approvedRoots),
    documents: Array.isArray(state?.documents) ? state.documents : [],
    chunks: Array.isArray(state?.chunks) ? state.chunks : [],
    queries: Array.isArray(state?.queries) ? state.queries : [],
    benchmarks: Array.isArray(state?.benchmarks) ? state.benchmarks : [],
  };
}

function buildPrivacyBoundary(approvedRoots: readonly string[]): LocalRagPrivacyBoundary {
  return {
    localOnly: true,
    remoteTransfer: false,
    rawContentStoredInFlow: false,
    citationsContainSnippets: true,
    approvedRoots: normalizeApprovedRoots(approvedRoots),
  };
}

function isLocalRagIndexRuntime(value: unknown): value is LocalRagIndexRuntime {
  return value === "fixture" || value === "builtin-local" || value === "leann-compatible";
}

function normalizeApprovedRoots(roots: readonly string[]): string[] {
  return [
    ...new Set(roots.map((root) => path.resolve(root)).filter((root) => root.trim().length > 0)),
  ];
}

function normalizeDocumentPath(documentPath: string): string {
  const normalized = path.resolve(documentPath.trim());
  if (!normalized || normalized === path.parse(normalized).root) {
    throw new Error("Local RAG documents must use explicit file paths inside approved roots.");
  }
  return normalized;
}

function assertPathWithinApprovedRoots(documentPath: string, approvedRoots: readonly string[]) {
  if (!approvedRoots.some((root) => isPathInsideRoot(documentPath, root))) {
    throw new Error(`Local RAG document path is outside approved roots: ${documentPath}`);
  }
}

function isPathInsideRoot(candidate: string, root: string): boolean {
  const relative = path.relative(path.resolve(root), path.resolve(candidate));
  return (
    relative === "" || (!!relative && !relative.startsWith("..") && !path.isAbsolute(relative))
  );
}

function dedupeDocuments(documents: readonly LocalRagDocument[]): LocalRagDocument[] {
  const seen = new Set<string>();
  const result: LocalRagDocument[] = [];
  for (const document of documents) {
    const key = `${document.documentId.trim()}::${path.resolve(document.path.trim())}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push(document);
    }
  }
  return result;
}

function chunkDocument(
  document: LocalRagDocument,
  normalizedPath: string,
  chunkSize: number,
  chunkOverlap: number,
): LocalRagInMemoryChunk[] {
  const content = document.content;
  const chunks: LocalRagInMemoryChunk[] = [];
  const documentId = document.documentId.trim() || normalizedPath;
  if (content.length === 0) {
    return [
      {
        chunkId: `${documentId}:chunk-0`,
        documentId,
        path: normalizedPath,
        ...(document.title?.trim() ? { title: document.title.trim() } : {}),
        startOffset: 0,
        endOffset: 0,
        tokenCount: 0,
        content: "",
        terms: [],
      },
    ];
  }
  let start = 0;
  let index = 0;
  while (start < content.length) {
    const end = Math.min(content.length, start + chunkSize);
    const chunkContent = content.slice(start, end);
    const terms = tokenize(chunkContent);
    chunks.push({
      chunkId: `${documentId}:chunk-${index}`,
      documentId,
      path: normalizedPath,
      ...(document.title?.trim() ? { title: document.title.trim() } : {}),
      startOffset: start,
      endOffset: end,
      tokenCount: terms.length,
      content: chunkContent,
      terms,
    });
    if (end >= content.length) {
      break;
    }
    start = Math.max(start + 1, end - chunkOverlap);
    index += 1;
  }
  return chunks;
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9_]+/u)
    .map((token) => token.trim())
    .filter((token) => token.length >= 2);
}

function scoreChunk(chunkTerms: readonly string[], queryTerms: readonly string[]): number {
  if (queryTerms.length === 0 || chunkTerms.length === 0) {
    return 0;
  }
  const frequency = new Map<string, number>();
  for (const term of chunkTerms) {
    frequency.set(term, (frequency.get(term) ?? 0) + 1);
  }
  let score = 0;
  for (const term of new Set(queryTerms)) {
    score += frequency.get(term) ?? 0;
  }
  return Number((score / Math.sqrt(chunkTerms.length)).toFixed(6));
}

function trimSnippet(content: string, maxSnippetChars: number): string {
  const limit = positiveIntegerOr(maxSnippetChars, DEFAULT_MAX_SNIPPET_CHARS);
  const normalized = content.replace(/\s+/gu, " ").trim();
  if (normalized.length <= limit) {
    return normalized;
  }
  return `${normalized.slice(0, Math.max(0, limit - 1)).trimEnd()}…`;
}

function estimateIndexBytes(
  documents: readonly LocalRagIndexedDocumentMetadata[],
  chunks: readonly LocalRagInMemoryChunk[],
  indexedTerms: number,
): number {
  const metadataBytes = Buffer.byteLength(
    JSON.stringify({ documents, chunks: chunks.length }),
    "utf8",
  );
  return (
    metadataBytes +
    indexedTerms * 24 +
    chunks.reduce((sum, chunk) => sum + chunk.terms.length * 8, 0)
  );
}

function checksumText(text: string): string {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function buildQueryBenchmarkFromState(
  state: LocalRagIndexAdapterRunState,
  result: LocalRagQueryResult,
  measuredAt?: number,
): LocalRagBenchmark {
  const previousQueryLatencies = state.queries.map((query) => query.latencyMs);
  const latencies = [...previousQueryLatencies, result.latencyMs];
  return {
    documentsIndexed: state.documents.length,
    totalBytes: state.documents.reduce((sum, document) => sum + document.byteLength, 0),
    totalChunks: state.chunks.length,
    indexedTerms: 0,
    indexBuildLatencyMs: state.benchmarks.at(-1)?.indexBuildLatencyMs ?? 0,
    queriesEvaluated: latencies.length,
    averageQueryLatencyMs: Number(
      (
        latencies.reduce((sum, latency) => sum + latency, 0) / Math.max(1, latencies.length)
      ).toFixed(3),
    ),
    estimatedIndexBytes: state.benchmarks.at(-1)?.estimatedIndexBytes ?? 0,
    storageMode: "local-adapter-metadata",
    measuredAt: measuredAt ?? Date.now(),
  };
}

function positiveIntegerOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.floor(value)
    : fallback;
}

function stateToJsonValue(state: LocalRagIndexAdapterRunState): JsonValue {
  return state as unknown as JsonValue;
}
