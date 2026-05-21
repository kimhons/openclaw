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

export const REPOSITORY_KNOWLEDGE_GRAPH_ADAPTER_CONTROLLER_ID =
  "sentraos/repository-knowledge-graph-adapter" as const;

export const REPOSITORY_KNOWLEDGE_GRAPH_ADAPTER_POLICY_VERSION =
  "sentraos-repo-graph-policy-v1" as const;

export const REPOSITORY_KNOWLEDGE_GRAPH_REQUIRED_PRESERVATION_RULE_IDS = [
  "preserve-agent-runtime",
  "preserve-task-ledger",
  "preserve-developer-workflow",
  "preserve-repository-boundary",
  "preserve-secret-boundary",
  "preserve-local-data-boundary",
  "preserve-citation-traceability",
] as const;

export type RepositoryKnowledgeGraphRuntime = "fixture" | "builtin-local" | "graphify-compatible";

export type RepositoryGraphNodeType = "file" | "directory" | "symbol" | "schema" | "doc" | "script";

export type RepositoryGraphEdgeType = "imports" | "exports" | "references" | "contains" | "defines";

export type RepositoryKnowledgeGraphFeatureFlag = {
  enabled: boolean;
  defaultRuntime: RepositoryKnowledgeGraphRuntime;
  maxFileBytes: number;
  maxFiles: number;
  maxEdges: number;
};

type RepositoryKnowledgeGraphFeatureFlagConfig = NonNullable<
  NonNullable<AgentDefaultsConfig["experimental"]>["sentraOsRepositoryKnowledgeGraph"]
>;

export type RepositoryKnowledgeGraphProfile = {
  readonly controllerId: typeof REPOSITORY_KNOWLEDGE_GRAPH_ADAPTER_CONTROLLER_ID;
  readonly policyVersion: typeof REPOSITORY_KNOWLEDGE_GRAPH_ADAPTER_POLICY_VERSION;
  readonly ownerKey: string;
  readonly goal: string;
  readonly requesterOrigin?: TaskFlowRecord["requesterOrigin"];
  readonly enabled: boolean;
  readonly defaultRuntime: RepositoryKnowledgeGraphRuntime;
  readonly maxFileBytes: number;
  readonly maxFiles: number;
  readonly maxEdges: number;
};

export type RepositoryGraphSourceFile = {
  readonly fileId?: string;
  readonly path: string;
  readonly content: string;
  readonly language?: string;
  readonly updatedAt?: number;
};

export type RepositoryGraphFileMetadata = {
  readonly fileId: string;
  readonly path: string;
  readonly nodeId: string;
  readonly nodeType: RepositoryGraphNodeType;
  readonly language: string;
  readonly byteLength: number;
  readonly charLength: number;
  readonly checksum: string;
  readonly symbolCount: number;
  readonly importCount: number;
  readonly updatedAt?: number;
};

export type RepositoryGraphNode = {
  readonly nodeId: string;
  readonly nodeType: RepositoryGraphNodeType;
  readonly name: string;
  readonly path: string;
  readonly language?: string;
  readonly startLine?: number;
  readonly endLine?: number;
  readonly symbolKind?: RepositorySymbolKind;
};

export type RepositoryGraphEdge = {
  readonly edgeId: string;
  readonly edgeType: RepositoryGraphEdgeType;
  readonly fromNodeId: string;
  readonly toNodeId: string;
  readonly path: string;
  readonly citation: RepositoryGraphCitation;
};

export type RepositorySymbolKind =
  | "function"
  | "class"
  | "type"
  | "interface"
  | "schema"
  | "constant";

export type RepositoryGraphCitation = {
  readonly path: string;
  readonly nodeId: string;
  readonly nodeType: RepositoryGraphNodeType;
  readonly startLine?: number;
  readonly endLine?: number;
  readonly edgeId?: string;
  readonly edgeType?: RepositoryGraphEdgeType;
  readonly reason: string;
  readonly score?: number;
};

export type RepositoryGraphQueryResult = {
  readonly query: string;
  readonly answer: string;
  readonly citations: readonly RepositoryGraphCitation[];
  readonly matchedNodeIds: readonly string[];
  readonly matchedEdgeIds: readonly string[];
  readonly totalMatches: number;
  readonly latencyMs: number;
  readonly privacy: RepositoryKnowledgeGraphPrivacyBoundary;
  readonly createdAt: number;
};

export type RepositoryKnowledgeGraphBenchmark = {
  readonly filesIndexed: number;
  readonly totalBytes: number;
  readonly nodes: number;
  readonly edges: number;
  readonly buildLatencyMs: number;
  readonly queriesEvaluated: number;
  readonly averageQueryLatencyMs: number;
  readonly storageMode: "in-memory-fixture" | "local-adapter-metadata";
  readonly measuredAt: number;
};

export type RepositoryKnowledgeGraphPrivacyBoundary = {
  readonly localOnly: true;
  readonly remoteTransfer: false;
  readonly rawContentStoredInFlow: false;
  readonly citationsContainFilePaths: true;
  readonly approvedRoots: readonly string[];
};

export type RepositoryKnowledgeGraphRunState = {
  readonly policyVersion: typeof REPOSITORY_KNOWLEDGE_GRAPH_ADAPTER_POLICY_VERSION;
  readonly runtime: RepositoryKnowledgeGraphRuntime;
  readonly mode: "fixture-repository-graph-evaluation" | "local-repository-graph-evaluation";
  readonly preservationRuleIds: readonly (typeof REPOSITORY_KNOWLEDGE_GRAPH_REQUIRED_PRESERVATION_RULE_IDS)[number][];
  readonly privacy: RepositoryKnowledgeGraphPrivacyBoundary;
  readonly files: readonly RepositoryGraphFileMetadata[];
  readonly nodes: readonly RepositoryGraphNode[];
  readonly edges: readonly RepositoryGraphEdge[];
  readonly queries: readonly RepositoryGraphQueryResult[];
  readonly benchmarks: readonly RepositoryKnowledgeGraphBenchmark[];
};

export type CreateRepositoryKnowledgeGraphEvaluationRunParams = {
  ownerKey: string;
  goal: string;
  requesterOrigin?: TaskFlowRecord["requesterOrigin"];
  notifyPolicy?: TaskNotifyPolicy;
  runtime?: RepositoryKnowledgeGraphRuntime;
  currentStep?: string | null;
  approvedRoots?: readonly string[];
  createdAt?: number;
  enabled?: boolean;
  experimental?: AgentDefaultsConfig["experimental"];
};

export type BuildRepositoryGraphParams = {
  flowId: string;
  expectedRevision?: number;
  files: readonly RepositoryGraphSourceFile[];
  approvedRoots?: readonly string[];
  maxFileBytes?: number;
  maxFiles?: number;
  maxEdges?: number;
  updatedAt?: number;
};

export type QueryRepositoryGraphParams = {
  flowId: string;
  expectedRevision?: number;
  files?: readonly RepositoryGraphSourceFile[];
  query: string;
  maxResults?: number;
  updatedAt?: number;
};

type BuiltRepositoryGraph = {
  readonly files: readonly RepositoryGraphFileMetadata[];
  readonly nodes: readonly RepositoryGraphNode[];
  readonly edges: readonly RepositoryGraphEdge[];
  readonly benchmark: RepositoryKnowledgeGraphBenchmark;
};

type MutableGraph = {
  readonly nodes: RepositoryGraphNode[];
  readonly edges: RepositoryGraphEdge[];
  readonly nodeIds: Set<string>;
  readonly edgeIds: Set<string>;
};

type ScoredCitation = {
  readonly citation: RepositoryGraphCitation;
  readonly score: number;
  readonly matchedNodeId: string;
  readonly matchedEdgeId?: string;
};

const DEFAULT_MAX_FILE_BYTES = 250_000;
const DEFAULT_MAX_FILES = 2_000;
const DEFAULT_MAX_EDGES = 20_000;
const DEFAULT_QUERY_RESULTS = 5;

const EXTENSION_TO_LANGUAGE = new Map<string, string>([
  [".ts", "typescript"],
  [".tsx", "typescript"],
  [".js", "javascript"],
  [".jsx", "javascript"],
  [".mjs", "javascript"],
  [".cjs", "javascript"],
  [".json", "json"],
  [".md", "markdown"],
  [".mdx", "markdown"],
  [".yml", "yaml"],
  [".yaml", "yaml"],
  [".sql", "sql"],
  [".sh", "shell"],
]);

const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"]);
const SCRIPT_EXTENSIONS = new Set([".sh", ".bash", ".zsh"]);
const DOC_EXTENSIONS = new Set([".md", ".mdx", ".txt", ".rst"]);
const SCHEMA_EXTENSIONS = new Set([".json", ".jsonc", ".yml", ".yaml", ".sql"]);

export function isRepoKnowledgeGraphEnabled(
  experimental?: AgentDefaultsConfig["experimental"],
): boolean {
  return experimental?.sentraOsRepositoryKnowledgeGraph?.enabled === true;
}

export function resolveRepoKnowledgeGraphFeatureFlag(
  experimental?: AgentDefaultsConfig["experimental"],
): RepositoryKnowledgeGraphFeatureFlag {
  const config: Partial<RepositoryKnowledgeGraphFeatureFlagConfig> =
    experimental?.sentraOsRepositoryKnowledgeGraph ?? {};
  return {
    enabled: isRepoKnowledgeGraphEnabled(experimental),
    defaultRuntime: isRepositoryKnowledgeGraphRuntime(config.defaultRuntime)
      ? config.defaultRuntime
      : "fixture",
    maxFileBytes: positiveIntegerOr(config.maxFileBytes, DEFAULT_MAX_FILE_BYTES),
    maxFiles: positiveIntegerOr(config.maxFiles, DEFAULT_MAX_FILES),
    maxEdges: positiveIntegerOr(config.maxEdges, DEFAULT_MAX_EDGES),
  };
}

export function createRepoKnowledgeGraphProfile(params: {
  ownerKey: string;
  goal: string;
  requesterOrigin?: TaskFlowRecord["requesterOrigin"];
  experimental?: AgentDefaultsConfig["experimental"];
  enabled?: boolean;
  defaultRuntime?: RepositoryKnowledgeGraphRuntime;
  maxFileBytes?: number;
  maxFiles?: number;
  maxEdges?: number;
}): RepositoryKnowledgeGraphProfile {
  const flag = resolveRepoKnowledgeGraphFeatureFlag(params.experimental);
  return {
    controllerId: REPOSITORY_KNOWLEDGE_GRAPH_ADAPTER_CONTROLLER_ID,
    policyVersion: REPOSITORY_KNOWLEDGE_GRAPH_ADAPTER_POLICY_VERSION,
    ownerKey: params.ownerKey,
    goal: params.goal,
    requesterOrigin: params.requesterOrigin,
    enabled: params.enabled ?? flag.enabled,
    defaultRuntime: params.defaultRuntime ?? flag.defaultRuntime,
    maxFileBytes: params.maxFileBytes ?? flag.maxFileBytes,
    maxFiles: params.maxFiles ?? flag.maxFiles,
    maxEdges: params.maxEdges ?? flag.maxEdges,
  };
}

export function createRepoKnowledgeGraphEvaluationRun(
  params: CreateRepositoryKnowledgeGraphEvaluationRunParams,
): TaskFlowRecord {
  const flag = resolveRepoKnowledgeGraphFeatureFlag(params.experimental);
  const enabled = params.enabled ?? flag.enabled;
  if (!enabled) {
    throw new Error(
      "SentraOS repository knowledge graph adapter is disabled. Enable agents.defaults.experimental.sentraOsRepositoryKnowledgeGraph.enabled before creating graph evaluation runs.",
    );
  }

  const runtime = params.runtime ?? flag.defaultRuntime;
  const approvedRoots = normalizeApprovedRoots(params.approvedRoots ?? []);
  const state = buildInitialRepositoryKnowledgeGraphState({ runtime, approvedRoots });

  return createManagedTaskFlow({
    ownerKey: params.ownerKey,
    controllerId: REPOSITORY_KNOWLEDGE_GRAPH_ADAPTER_CONTROLLER_ID,
    goal: params.goal,
    requesterOrigin: params.requesterOrigin,
    notifyPolicy: params.notifyPolicy,
    currentStep: params.currentStep ?? "repository-knowledge-graph-evaluation-created",
    stateJson: stateToJsonValue(state),
    createdAt: params.createdAt,
  });
}

export function buildRepositoryGraph(params: BuildRepositoryGraphParams): {
  benchmark: RepositoryKnowledgeGraphBenchmark;
  update: ReturnType<typeof updateFlowRecordByIdExpectedRevision>;
} {
  const flow = requireRepositoryKnowledgeGraphFlow(params.flowId);
  const state = readRepositoryKnowledgeGraphState(flow);
  const approvedRoots = normalizeApprovedRoots(params.approvedRoots ?? state.privacy.approvedRoots);
  const built = buildRepositoryGraphFromFiles({
    files: params.files,
    approvedRoots,
    maxFileBytes: params.maxFileBytes,
    maxFiles: params.maxFiles,
    maxEdges: params.maxEdges,
    measuredAt: params.updatedAt,
  });
  const nextState: RepositoryKnowledgeGraphRunState = {
    ...state,
    privacy: buildPrivacyBoundary(approvedRoots),
    files: built.files,
    nodes: built.nodes,
    edges: built.edges,
    benchmarks: [...state.benchmarks, built.benchmark],
  };

  const update = updateGraphState({
    flow,
    expectedRevision: params.expectedRevision,
    state: nextState,
    currentStep: "repository-knowledge-graph-built",
    updatedAt: params.updatedAt,
  });

  return { benchmark: built.benchmark, update };
}

export function queryRepositoryGraph(params: {
  files: readonly RepositoryGraphSourceFile[];
  approvedRoots: readonly string[];
  query: string;
  maxResults?: number;
  maxFileBytes?: number;
  maxFiles?: number;
  maxEdges?: number;
  measuredAt?: number;
}): RepositoryGraphQueryResult {
  const startedAt = Date.now();
  const approvedRoots = normalizeApprovedRoots(params.approvedRoots);
  const built = buildRepositoryGraphFromFiles({
    files: params.files,
    approvedRoots,
    maxFileBytes: params.maxFileBytes,
    maxFiles: params.maxFiles,
    maxEdges: params.maxEdges,
    measuredAt: params.measuredAt,
  });
  return searchBuiltRepositoryGraph({
    built,
    query: params.query,
    maxResults: params.maxResults ?? DEFAULT_QUERY_RESULTS,
    approvedRoots,
    startedAt,
    createdAt: params.measuredAt,
  });
}

export function recordGraphQuery(params: QueryRepositoryGraphParams): {
  result: RepositoryGraphQueryResult;
  update: ReturnType<typeof updateFlowRecordByIdExpectedRevision>;
} {
  const flow = requireRepositoryKnowledgeGraphFlow(params.flowId);
  const state = readRepositoryKnowledgeGraphState(flow);
  const result = params.files
    ? queryRepositoryGraph({
        files: params.files,
        approvedRoots: state.privacy.approvedRoots,
        query: params.query,
        maxResults: params.maxResults,
        measuredAt: params.updatedAt,
      })
    : searchBuiltRepositoryGraph({
        built: {
          files: state.files,
          nodes: state.nodes,
          edges: state.edges,
          benchmark: state.benchmarks.at(-1) ?? emptyBenchmark(params.updatedAt),
        },
        query: params.query,
        maxResults: params.maxResults ?? DEFAULT_QUERY_RESULTS,
        approvedRoots: state.privacy.approvedRoots,
        startedAt: Date.now(),
        createdAt: params.updatedAt,
      });

  const nextState: RepositoryKnowledgeGraphRunState = {
    ...state,
    queries: [...state.queries, result],
    benchmarks: [
      ...state.benchmarks,
      buildQueryBenchmarkFromState(state, result, params.updatedAt),
    ],
  };

  const update = updateGraphState({
    flow,
    expectedRevision: params.expectedRevision,
    state: nextState,
    currentStep: "repository-knowledge-graph-query-evaluated",
    updatedAt: params.updatedAt,
  });

  return { result, update };
}

export function updateGraphState(params: {
  flow: TaskFlowRecord;
  expectedRevision?: number;
  state: RepositoryKnowledgeGraphRunState;
  currentStep: string;
  updatedAt?: number;
}): ReturnType<typeof updateFlowRecordByIdExpectedRevision> {
  if (params.flow.controllerId !== REPOSITORY_KNOWLEDGE_GRAPH_ADAPTER_CONTROLLER_ID) {
    throw new Error("TaskFlow is not managed by the repository knowledge graph adapter.");
  }
  return updateFlowRecordByIdExpectedRevision({
    flowId: params.flow.flowId,
    expectedRevision: params.expectedRevision ?? params.flow.revision,
    patch: {
      currentStep: params.currentStep,
      stateJson: stateToJsonValue(params.state),
      updatedAt: params.updatedAt,
    },
  });
}

export function finishRepoKnowledgeGraphRun(params: {
  flowId: string;
  expectedRevision?: number;
  currentStep?: string | null;
  endedAt?: number;
  updatedAt?: number;
}) {
  const flow = requireRepositoryKnowledgeGraphFlow(params.flowId);
  return finishFlow({
    flowId: flow.flowId,
    expectedRevision: params.expectedRevision ?? flow.revision,
    currentStep: params.currentStep ?? "repository-knowledge-graph-evaluation-complete",
    stateJson: flow.stateJson,
    updatedAt: params.updatedAt ?? params.endedAt,
    endedAt: params.endedAt ?? params.updatedAt ?? Date.now(),
  });
}

export function failRepoKnowledgeGraphRun(params: {
  flowId: string;
  expectedRevision?: number;
  error?: string;
  blockedSummary?: string | null;
  endedAt?: number;
  updatedAt?: number;
}) {
  const flow = requireRepositoryKnowledgeGraphFlow(params.flowId);
  return failFlow({
    flowId: flow.flowId,
    expectedRevision: params.expectedRevision ?? flow.revision,
    currentStep: "repository-knowledge-graph-evaluation-failed",
    stateJson: flow.stateJson,
    blockedSummary: params.blockedSummary ?? params.error ?? null,
    updatedAt: params.updatedAt ?? params.endedAt,
    endedAt: params.endedAt ?? params.updatedAt ?? Date.now(),
  });
}

export async function cancelRepoKnowledgeGraphRun(params: {
  cfg: OpenClawConfig;
  flowId: string;
}): Promise<Awaited<ReturnType<typeof cancelFlowById>>> {
  requireRepositoryKnowledgeGraphFlow(params.flowId);
  return cancelFlowById({ cfg: params.cfg, flowId: params.flowId });
}

export function buildRepositoryGraphFromFiles(params: {
  files: readonly RepositoryGraphSourceFile[];
  approvedRoots: readonly string[];
  maxFileBytes?: number;
  maxFiles?: number;
  maxEdges?: number;
  measuredAt?: number;
}): BuiltRepositoryGraph {
  const startedAt = Date.now();
  const approvedRoots = normalizeApprovedRoots(params.approvedRoots);
  if (approvedRoots.length === 0) {
    throw new Error(
      "Repository knowledge graph indexing requires at least one approved repository root.",
    );
  }

  const maxFiles = positiveIntegerOr(params.maxFiles, DEFAULT_MAX_FILES);
  const maxFileBytes = positiveIntegerOr(params.maxFileBytes, DEFAULT_MAX_FILE_BYTES);
  const maxEdges = positiveIntegerOr(params.maxEdges, DEFAULT_MAX_EDGES);
  const files = dedupeFiles(params.files).slice(0, maxFiles);
  const graph: MutableGraph = { nodes: [], edges: [], nodeIds: new Set(), edgeIds: new Set() };
  const metadata: RepositoryGraphFileMetadata[] = [];
  const normalizedFiles = files.map((file) =>
    normalizeSourceFile(file, approvedRoots, maxFileBytes),
  );
  const pathToFileNodeId = new Map(
    normalizedFiles.map((file) => [file.path, fileNodeId(file.path)]),
  );
  let totalBytes = 0;

  for (const file of normalizedFiles) {
    totalBytes += file.byteLength;
    addDirectoryNodesAndEdges(graph, file.path, approvedRoots, maxEdges);
    addNode(graph, {
      nodeId: fileNodeId(file.path),
      nodeType: classifyFileNodeType(file.path),
      name: path.basename(file.path),
      path: file.path,
      language: file.language,
    });
    addDirectoryContainsFileEdge(graph, file.path, approvedRoots, maxEdges);
  }

  for (const file of normalizedFiles) {
    const symbols = extractSymbols(file.content, file.path, file.language);
    const imports = extractImports(file.content, file.path, pathToFileNodeId);

    for (const symbol of symbols) {
      addNode(graph, symbol);
      addEdge(
        graph,
        {
          edgeId: edgeId("defines", fileNodeId(file.path), symbol.nodeId),
          edgeType: "defines",
          fromNodeId: fileNodeId(file.path),
          toNodeId: symbol.nodeId,
          path: file.path,
          citation: citationForNode(symbol, "File defines symbol for repository navigation."),
        },
        maxEdges,
      );
      addEdge(
        graph,
        {
          edgeId: edgeId("contains", fileNodeId(file.path), symbol.nodeId),
          edgeType: "contains",
          fromNodeId: fileNodeId(file.path),
          toNodeId: symbol.nodeId,
          path: file.path,
          citation: citationForNode(symbol, "File contains symbol node."),
        },
        maxEdges,
      );
      if (symbolIsExported(file.content, symbol.name)) {
        addEdge(
          graph,
          {
            edgeId: edgeId("exports", fileNodeId(file.path), symbol.nodeId),
            edgeType: "exports",
            fromNodeId: fileNodeId(file.path),
            toNodeId: symbol.nodeId,
            path: file.path,
            citation: citationForNode(symbol, "File exports symbol for local code navigation."),
          },
          maxEdges,
        );
      }
    }

    for (const importTarget of imports) {
      addEdge(
        graph,
        {
          edgeId: edgeId("imports", fileNodeId(file.path), importTarget.toNodeId),
          edgeType: "imports",
          fromNodeId: fileNodeId(file.path),
          toNodeId: importTarget.toNodeId,
          path: file.path,
          citation: {
            path: file.path,
            nodeId: fileNodeId(file.path),
            nodeType: classifyFileNodeType(file.path),
            edgeType: "imports",
            reason: `File imports local module ${path.basename(importTarget.targetPath)}.`,
          },
        },
        maxEdges,
      );
    }

    for (const reference of extractSymbolReferences(
      file.content,
      file.path,
      symbols,
      graph.nodes,
    )) {
      addEdge(graph, reference, maxEdges);
    }

    metadata.push({
      fileId: file.fileId,
      path: file.path,
      nodeId: fileNodeId(file.path),
      nodeType: classifyFileNodeType(file.path),
      language: file.language,
      byteLength: file.byteLength,
      charLength: file.content.length,
      checksum: checksumText(file.content),
      symbolCount: symbols.length,
      importCount: imports.length,
      ...(file.updatedAt !== undefined ? { updatedAt: file.updatedAt } : {}),
    });
  }

  return {
    files: metadata,
    nodes: graph.nodes,
    edges: graph.edges,
    benchmark: {
      filesIndexed: metadata.length,
      totalBytes,
      nodes: graph.nodes.length,
      edges: graph.edges.length,
      buildLatencyMs: Math.max(0, Date.now() - startedAt),
      queriesEvaluated: 0,
      averageQueryLatencyMs: 0,
      storageMode: "in-memory-fixture",
      measuredAt: params.measuredAt ?? Date.now(),
    },
  };
}

function searchBuiltRepositoryGraph(params: {
  built: BuiltRepositoryGraph;
  query: string;
  maxResults: number;
  approvedRoots: readonly string[];
  startedAt: number;
  createdAt?: number;
}): RepositoryGraphQueryResult {
  const query = params.query.trim();
  const queryTerms = tokenize(query);
  const nodeById = new Map(params.built.nodes.map((node) => [node.nodeId, node]));
  const scored: ScoredCitation[] = [];

  for (const node of params.built.nodes) {
    const score = scoreNode(node, queryTerms);
    if (score > 0) {
      scored.push({
        citation: {
          ...citationForNode(node, `Matched repository graph node ${node.name}.`),
          score,
        },
        score,
        matchedNodeId: node.nodeId,
      });
    }
  }

  for (const edge of params.built.edges) {
    const fromNode = nodeById.get(edge.fromNodeId);
    const toNode = nodeById.get(edge.toNodeId);
    const score = scoreEdge(edge, fromNode, toNode, queryTerms);
    if (score > 0) {
      scored.push({
        citation: {
          ...edge.citation,
          edgeId: edge.edgeId,
          edgeType: edge.edgeType,
          reason: `Matched ${edge.edgeType} relationship between ${fromNode?.name ?? edge.fromNodeId} and ${toNode?.name ?? edge.toNodeId}.`,
          score,
        },
        score,
        matchedNodeId: edge.fromNodeId,
        matchedEdgeId: edge.edgeId,
      });
    }
  }

  const citations = dedupeCitations(scored)
    .sort((a, b) => b.score - a.score || a.citation.path.localeCompare(b.citation.path))
    .slice(0, Math.max(0, params.maxResults));
  const citationPaths = [...new Set(citations.map((entry) => entry.citation.path))];
  const answer =
    citationPaths.length > 0
      ? `Repository graph found ${citationPaths.length} cited file path(s) for: ${query}`
      : `Repository graph did not find a cited local file path for: ${query}`;
  const matchedNodeIds = [...new Set(citations.map((entry) => entry.matchedNodeId))];
  const matchedEdgeIds = [
    ...new Set(
      citations
        .map((entry) => entry.matchedEdgeId)
        .filter((edge): edge is string => edge !== undefined),
    ),
  ];

  return {
    query,
    answer,
    citations: citations.map((entry) => entry.citation),
    matchedNodeIds,
    matchedEdgeIds,
    totalMatches: scored.length,
    latencyMs: Math.max(0, Date.now() - params.startedAt),
    privacy: buildPrivacyBoundary(params.approvedRoots),
    createdAt: params.createdAt ?? Date.now(),
  };
}

function requireRepositoryKnowledgeGraphFlow(flowId: string): TaskFlowRecord {
  const flow = getTaskFlowById(flowId);
  if (!flow) {
    throw new Error("Repository knowledge graph evaluation run not found.");
  }
  if (flow.controllerId !== REPOSITORY_KNOWLEDGE_GRAPH_ADAPTER_CONTROLLER_ID) {
    throw new Error("TaskFlow is not managed by the repository knowledge graph adapter.");
  }
  return flow;
}

function buildInitialRepositoryKnowledgeGraphState(params: {
  runtime: RepositoryKnowledgeGraphRuntime;
  approvedRoots: readonly string[];
}): RepositoryKnowledgeGraphRunState {
  return {
    policyVersion: REPOSITORY_KNOWLEDGE_GRAPH_ADAPTER_POLICY_VERSION,
    runtime: params.runtime,
    mode:
      params.runtime === "fixture"
        ? "fixture-repository-graph-evaluation"
        : "local-repository-graph-evaluation",
    preservationRuleIds: REPOSITORY_KNOWLEDGE_GRAPH_REQUIRED_PRESERVATION_RULE_IDS,
    privacy: buildPrivacyBoundary(params.approvedRoots),
    files: [],
    nodes: [],
    edges: [],
    queries: [],
    benchmarks: [],
  };
}

function readRepositoryKnowledgeGraphState(flow: TaskFlowRecord): RepositoryKnowledgeGraphRunState {
  const state = flow.stateJson as Partial<RepositoryKnowledgeGraphRunState> | undefined;
  const runtime = isRepositoryKnowledgeGraphRuntime(state?.runtime) ? state.runtime : "fixture";
  const approvedRoots = Array.isArray(state?.privacy?.approvedRoots)
    ? normalizeApprovedRoots(state.privacy.approvedRoots)
    : [];
  return {
    policyVersion: REPOSITORY_KNOWLEDGE_GRAPH_ADAPTER_POLICY_VERSION,
    runtime,
    mode:
      runtime === "fixture"
        ? "fixture-repository-graph-evaluation"
        : "local-repository-graph-evaluation",
    preservationRuleIds: REPOSITORY_KNOWLEDGE_GRAPH_REQUIRED_PRESERVATION_RULE_IDS,
    privacy: buildPrivacyBoundary(approvedRoots),
    files: Array.isArray(state?.files) ? state.files : [],
    nodes: Array.isArray(state?.nodes) ? state.nodes : [],
    edges: Array.isArray(state?.edges) ? state.edges : [],
    queries: Array.isArray(state?.queries) ? state.queries : [],
    benchmarks: Array.isArray(state?.benchmarks) ? state.benchmarks : [],
  };
}

function buildPrivacyBoundary(
  approvedRoots: readonly string[],
): RepositoryKnowledgeGraphPrivacyBoundary {
  return {
    localOnly: true,
    remoteTransfer: false,
    rawContentStoredInFlow: false,
    citationsContainFilePaths: true,
    approvedRoots: normalizeApprovedRoots(approvedRoots),
  };
}

function isRepositoryKnowledgeGraphRuntime(
  value: unknown,
): value is RepositoryKnowledgeGraphRuntime {
  return value === "fixture" || value === "builtin-local" || value === "graphify-compatible";
}

function normalizeSourceFile(
  sourceFile: RepositoryGraphSourceFile,
  approvedRoots: readonly string[],
  maxFileBytes: number,
): RepositoryGraphSourceFile & {
  path: string;
  fileId: string;
  language: string;
  byteLength: number;
} {
  const normalizedPath = normalizeRepositoryFilePath(sourceFile.path);
  assertPathWithinApprovedRoots(normalizedPath, approvedRoots);
  const byteLength = Buffer.byteLength(sourceFile.content, "utf8");
  if (byteLength > maxFileBytes) {
    throw new Error(
      `Repository graph file byte limit exceeded for ${normalizedPath}. Increase maxFileBytes only after confirming local privacy and storage constraints.`,
    );
  }
  return {
    ...sourceFile,
    path: normalizedPath,
    fileId: sourceFile.fileId?.trim() || normalizedPath,
    language: sourceFile.language?.trim() || languageForPath(normalizedPath),
    byteLength,
  };
}

function normalizeApprovedRoots(roots: readonly string[]): string[] {
  return [
    ...new Set(roots.map((root) => path.resolve(root)).filter((root) => root.trim().length > 0)),
  ];
}

function normalizeRepositoryFilePath(filePath: string): string {
  const normalized = path.resolve(filePath.trim());
  if (!normalized || normalized === path.parse(normalized).root) {
    throw new Error("Repository graph files must use explicit file paths inside approved roots.");
  }
  return normalized;
}

function assertPathWithinApprovedRoots(filePath: string, approvedRoots: readonly string[]) {
  if (!approvedRoots.some((root) => isPathInsideRoot(filePath, root))) {
    throw new Error(`Repository graph file path is outside approved roots: ${filePath}`);
  }
}

function isPathInsideRoot(candidate: string, root: string): boolean {
  const relative = path.relative(path.resolve(root), path.resolve(candidate));
  return (
    relative === "" || (!!relative && !relative.startsWith("..") && !path.isAbsolute(relative))
  );
}

function dedupeFiles(files: readonly RepositoryGraphSourceFile[]): RepositoryGraphSourceFile[] {
  const seen = new Set<string>();
  const result: RepositoryGraphSourceFile[] = [];
  for (const file of files) {
    const key = path.resolve(file.path.trim());
    if (!seen.has(key)) {
      seen.add(key);
      result.push(file);
    }
  }
  return result;
}

function addDirectoryNodesAndEdges(
  graph: MutableGraph,
  filePath: string,
  approvedRoots: readonly string[],
  maxEdges: number,
) {
  const root = nearestApprovedRoot(filePath, approvedRoots);
  if (!root) {
    return;
  }
  let current = root;
  addNode(graph, {
    nodeId: directoryNodeId(current),
    nodeType: "directory",
    name: path.basename(current) || current,
    path: current,
  });
  for (const segment of path
    .relative(root, path.dirname(filePath))
    .split(path.sep)
    .filter(Boolean)) {
    const parent = current;
    current = path.join(current, segment);
    addNode(graph, {
      nodeId: directoryNodeId(current),
      nodeType: "directory",
      name: path.basename(current),
      path: current,
    });
    addEdge(
      graph,
      {
        edgeId: edgeId("contains", directoryNodeId(parent), directoryNodeId(current)),
        edgeType: "contains",
        fromNodeId: directoryNodeId(parent),
        toNodeId: directoryNodeId(current),
        path: parent,
        citation: {
          path: parent,
          nodeId: directoryNodeId(current),
          nodeType: "directory",
          edgeType: "contains",
          reason: "Repository directory contains child directory.",
        },
      },
      maxEdges,
    );
  }
}

function addDirectoryContainsFileEdge(
  graph: MutableGraph,
  filePath: string,
  approvedRoots: readonly string[],
  maxEdges: number,
) {
  const parent = path.dirname(filePath);
  const root = nearestApprovedRoot(filePath, approvedRoots);
  if (!root) {
    return;
  }
  addNode(graph, {
    nodeId: directoryNodeId(parent),
    nodeType: "directory",
    name: path.basename(parent) || parent,
    path: parent,
  });
  addEdge(
    graph,
    {
      edgeId: edgeId("contains", directoryNodeId(parent), fileNodeId(filePath)),
      edgeType: "contains",
      fromNodeId: directoryNodeId(parent),
      toNodeId: fileNodeId(filePath),
      path: filePath,
      citation: {
        path: filePath,
        nodeId: fileNodeId(filePath),
        nodeType: classifyFileNodeType(filePath),
        edgeType: "contains",
        reason: "Repository directory contains source file.",
      },
    },
    maxEdges,
  );
}

function nearestApprovedRoot(
  filePath: string,
  approvedRoots: readonly string[],
): string | undefined {
  return approvedRoots
    .filter((root) => isPathInsideRoot(filePath, root))
    .sort((a, b) => b.length - a.length)[0];
}

function addNode(graph: MutableGraph, node: RepositoryGraphNode) {
  if (!graph.nodeIds.has(node.nodeId)) {
    graph.nodeIds.add(node.nodeId);
    graph.nodes.push(node);
  }
}

function addEdge(graph: MutableGraph, edge: RepositoryGraphEdge, maxEdges: number) {
  if (graph.edges.length >= maxEdges || graph.edgeIds.has(edge.edgeId)) {
    return;
  }
  graph.edgeIds.add(edge.edgeId);
  graph.edges.push(edge);
}

function extractSymbols(
  content: string,
  filePath: string,
  language: string,
): RepositoryGraphNode[] {
  if (!isSourceLike(language, filePath)) {
    return [];
  }
  const symbols: RepositoryGraphNode[] = [];
  const patterns: Array<{ kind: RepositorySymbolKind; regex: RegExp }> = [
    { kind: "function", regex: /(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/gu },
    { kind: "class", regex: /(?:export\s+)?class\s+([A-Za-z_$][\w$]*)/gu },
    { kind: "interface", regex: /(?:export\s+)?interface\s+([A-Za-z_$][\w$]*)/gu },
    { kind: "type", regex: /(?:export\s+)?type\s+([A-Za-z_$][\w$]*)\s*=/gu },
    { kind: "constant", regex: /(?:export\s+)?const\s+([A-Za-z_$][\w$]*)\s*=/gu },
  ];
  for (const pattern of patterns) {
    for (const match of content.matchAll(pattern.regex)) {
      const name = match[1];
      if (!name) {
        continue;
      }
      const line = lineNumberAtOffset(content, match.index ?? 0);
      symbols.push({
        nodeId: symbolNodeId(filePath, name),
        nodeType: "symbol",
        name,
        path: filePath,
        language,
        startLine: line,
        endLine: line,
        symbolKind: pattern.kind,
      });
    }
  }
  return dedupeNodes(symbols);
}

function extractImports(
  content: string,
  filePath: string,
  pathToFileNodeId: ReadonlyMap<string, string>,
): Array<{ toNodeId: string; targetPath: string }> {
  const imports: Array<{ toNodeId: string; targetPath: string }> = [];
  const patterns = [
    /import\s+(?:type\s+)?(?:[^'";]+?\s+from\s+)?["']([^"']+)["']/gu,
    /export\s+(?:type\s+)?(?:[^'";]+?\s+from\s+)["']([^"']+)["']/gu,
    /require\(\s*["']([^"']+)["']\s*\)/gu,
  ];
  for (const pattern of patterns) {
    for (const match of content.matchAll(pattern)) {
      const specifier = match[1];
      if (!specifier?.startsWith(".")) {
        continue;
      }
      const targetPath = resolveLocalImportPath(filePath, specifier, pathToFileNodeId);
      if (targetPath) {
        imports.push({
          toNodeId: pathToFileNodeId.get(targetPath) ?? fileNodeId(targetPath),
          targetPath,
        });
      }
    }
  }
  return imports;
}

function extractSymbolReferences(
  content: string,
  filePath: string,
  localSymbols: readonly RepositoryGraphNode[],
  nodes: readonly RepositoryGraphNode[],
): RepositoryGraphEdge[] {
  const localSymbolIds = new Set(localSymbols.map((symbol) => symbol.nodeId));
  const references: RepositoryGraphEdge[] = [];
  for (const node of nodes) {
    if (node.nodeType !== "symbol" || node.path === filePath || localSymbolIds.has(node.nodeId)) {
      continue;
    }
    const referencePattern = new RegExp(`\\b${escapeRegExp(node.name)}\\b`, "u");
    if (referencePattern.test(content)) {
      references.push({
        edgeId: edgeId("references", fileNodeId(filePath), node.nodeId),
        edgeType: "references",
        fromNodeId: fileNodeId(filePath),
        toNodeId: node.nodeId,
        path: filePath,
        citation: {
          path: filePath,
          nodeId: fileNodeId(filePath),
          nodeType: classifyFileNodeType(filePath),
          edgeType: "references",
          reason: `File references symbol ${node.name}.`,
        },
      });
    }
  }
  return references;
}

function resolveLocalImportPath(
  fromFilePath: string,
  specifier: string,
  pathToFileNodeId: ReadonlyMap<string, string>,
): string | undefined {
  const base = path.resolve(path.dirname(fromFilePath), specifier);
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    `${base}.js`,
    `${base}.jsx`,
    `${base}.mjs`,
    `${base}.cjs`,
    path.join(base, "index.ts"),
    path.join(base, "index.tsx"),
    path.join(base, "index.js"),
    path.join(base, "index.jsx"),
  ];
  return candidates.find((candidate) => pathToFileNodeId.has(candidate));
}

function classifyFileNodeType(filePath: string): RepositoryGraphNodeType {
  const base = path.basename(filePath).toLowerCase();
  const ext = path.extname(filePath).toLowerCase();
  if (SCRIPT_EXTENSIONS.has(ext) || base.includes("script")) {
    return "script";
  }
  if (SCHEMA_EXTENSIONS.has(ext) || base.includes("schema")) {
    return "schema";
  }
  if (DOC_EXTENSIONS.has(ext) || base.startsWith("readme")) {
    return "doc";
  }
  return "file";
}

function languageForPath(filePath: string): string {
  return EXTENSION_TO_LANGUAGE.get(path.extname(filePath).toLowerCase()) ?? "text";
}

function isSourceLike(language: string, filePath: string): boolean {
  return (
    SOURCE_EXTENSIONS.has(path.extname(filePath).toLowerCase()) ||
    language === "typescript" ||
    language === "javascript"
  );
}

function symbolIsExported(content: string, symbolName: string): boolean {
  const escaped = escapeRegExp(symbolName);
  return new RegExp(
    `export\\s+(?:async\\s+)?(?:function|class|interface|type|const)\\s+${escaped}\\b`,
    "u",
  ).test(content);
}

function scoreNode(node: RepositoryGraphNode, queryTerms: readonly string[]): number {
  const nodeTerms = tokenize(
    [node.name, node.path, node.nodeType, node.language, node.symbolKind].filter(Boolean).join(" "),
  );
  return scoreTerms(nodeTerms, queryTerms);
}

function scoreEdge(
  edge: RepositoryGraphEdge,
  fromNode: RepositoryGraphNode | undefined,
  toNode: RepositoryGraphNode | undefined,
  queryTerms: readonly string[],
): number {
  const edgeTerms = tokenize(
    [
      edge.edgeType,
      edge.path,
      edge.citation.reason,
      fromNode?.name,
      toNode?.name,
      fromNode?.nodeType,
      toNode?.nodeType,
    ]
      .filter(Boolean)
      .join(" "),
  );
  return scoreTerms(edgeTerms, queryTerms);
}

function scoreTerms(candidateTerms: readonly string[], queryTerms: readonly string[]): number {
  if (candidateTerms.length === 0 || queryTerms.length === 0) {
    return 0;
  }
  const candidateSet = new Set(candidateTerms);
  let score = 0;
  for (const term of new Set(queryTerms)) {
    if (candidateSet.has(term)) {
      score += 2;
    } else if (
      [...candidateSet].some((candidate) => candidate.includes(term) || term.includes(candidate))
    ) {
      score += 1;
    }
  }
  return Number((score / Math.sqrt(candidateTerms.length)).toFixed(6));
}

function dedupeCitations(scored: readonly ScoredCitation[]): ScoredCitation[] {
  const byKey = new Map<string, ScoredCitation>();
  for (const entry of scored) {
    const key = `${entry.citation.path}::${entry.citation.nodeId}::${entry.citation.edgeId ?? "node"}`;
    const existing = byKey.get(key);
    if (!existing || entry.score > existing.score) {
      byKey.set(key, entry);
    }
  }
  return [...byKey.values()];
}

function citationForNode(node: RepositoryGraphNode, reason: string): RepositoryGraphCitation {
  return {
    path: node.path,
    nodeId: node.nodeId,
    nodeType: node.nodeType,
    ...(node.startLine !== undefined ? { startLine: node.startLine } : {}),
    ...(node.endLine !== undefined ? { endLine: node.endLine } : {}),
    reason,
  };
}

function dedupeNodes(nodes: readonly RepositoryGraphNode[]): RepositoryGraphNode[] {
  const byId = new Map<string, RepositoryGraphNode>();
  for (const node of nodes) {
    byId.set(node.nodeId, node);
  }
  return [...byId.values()];
}

function tokenize(text: string): string[] {
  return splitCamelCase(text)
    .toLowerCase()
    .split(/[^a-z0-9_]+/u)
    .map((token) => token.trim())
    .filter((token) => token.length >= 2);
}

function splitCamelCase(text: string): string {
  return text.replace(/([a-z0-9])([A-Z])/gu, "$1 $2");
}

function lineNumberAtOffset(content: string, offset: number): number {
  return content.slice(0, Math.max(0, offset)).split(/\r?\n/u).length;
}

function fileNodeId(filePath: string): string {
  return `file:${filePath}`;
}

function directoryNodeId(directoryPath: string): string {
  return `directory:${directoryPath}`;
}

function symbolNodeId(filePath: string, symbolName: string): string {
  return `symbol:${filePath}#${symbolName}`;
}

function edgeId(edgeType: RepositoryGraphEdgeType, fromNodeId: string, toNodeId: string): string {
  return `edge:${edgeType}:${fromNodeId}->${toNodeId}`;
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
  state: RepositoryKnowledgeGraphRunState,
  result: RepositoryGraphQueryResult,
  measuredAt?: number,
): RepositoryKnowledgeGraphBenchmark {
  const previousQueryLatencies = state.queries.map((query) => query.latencyMs);
  const latencies = [...previousQueryLatencies, result.latencyMs];
  return {
    filesIndexed: state.files.length,
    totalBytes: state.files.reduce((sum, file) => sum + file.byteLength, 0),
    nodes: state.nodes.length,
    edges: state.edges.length,
    buildLatencyMs: state.benchmarks.at(-1)?.buildLatencyMs ?? 0,
    queriesEvaluated: latencies.length,
    averageQueryLatencyMs: Number(
      (
        latencies.reduce((sum, latency) => sum + latency, 0) / Math.max(1, latencies.length)
      ).toFixed(3),
    ),
    storageMode: "local-adapter-metadata",
    measuredAt: measuredAt ?? Date.now(),
  };
}

function emptyBenchmark(measuredAt?: number): RepositoryKnowledgeGraphBenchmark {
  return {
    filesIndexed: 0,
    totalBytes: 0,
    nodes: 0,
    edges: 0,
    buildLatencyMs: 0,
    queriesEvaluated: 0,
    averageQueryLatencyMs: 0,
    storageMode: "local-adapter-metadata",
    measuredAt: measuredAt ?? Date.now(),
  };
}

function positiveIntegerOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.floor(value)
    : fallback;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}

function stateToJsonValue(state: RepositoryKnowledgeGraphRunState): JsonValue {
  return state as unknown as JsonValue;
}
