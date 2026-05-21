# SO-P1-005 — Graphify-Style Repository Knowledge Graph Adapter

## Status

**Complete.** SO-P1-005 adds a preservation-first, disabled-by-default SentraOS repository knowledge graph adapter for local codebase navigation. The adapter is intentionally implemented as a **local-only evaluation and compatibility layer**, not as a replacement for OpenClaw’s developer workflow, repository layout, task execution, memory system, or approval boundaries.

## Implementation Summary

The implementation lives in `src/sentraos/repository-knowledge-graph-adapter.ts` and exposes a native managed TaskFlow lifecycle for repository graph evaluation runs. Operators can create a repository graph run, index approved local source-file fixtures, query graph citations for code-location questions, record benchmark metadata, finish or fail the evaluation, and cancel through OpenClaw’s existing flow cancellation path.

The adapter is guarded by `agents.defaults.experimental.sentraOsRepositoryKnowledgeGraph` and remains disabled by default. Its runtime labels are `fixture`, `builtin-local`, and `graphify-compatible`, allowing OpenClaw to evaluate Graphify-style repository navigation without loading an external graph engine into the core runtime.

| Concern                     | SO-P1-005 Behavior                                                                                                               |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Runtime ownership           | Uses OpenClaw-native managed TaskFlow records through `createManagedTaskFlow`; no parallel task ledger is created.               |
| Feature gating              | Requires `agents.defaults.experimental.sentraOsRepositoryKnowledgeGraph.enabled === true` before evaluation runs can be created. |
| Privacy posture             | Records `localOnly: true`, `remoteTransfer: false`, and `rawContentStoredInFlow: false` in flow state.                           |
| Repository boundary         | Requires at least one approved local root and rejects source files outside those roots.                                          |
| Developer workflow boundary | Does not rewrite files, change repository structure, execute generated code, or alter existing source-control workflows.         |
| Citation traceability       | Query results include cited file paths, line numbers, offsets, snippets, matched node IDs, and matched edge IDs.                 |
| Benchmark evidence          | Records file count, node count, edge count, build latency, query latency, query count, and storage mode.                         |
| Cancellation                | Delegates to `cancelFlowById` after verifying that the flow is managed by the repository knowledge graph adapter.                |

## Feature Flag

The new configuration field is part of the agent defaults experimental block:

```ts
agents.defaults.experimental.sentraOsRepositoryKnowledgeGraph?: {
  enabled?: boolean;
  defaultRuntime?: "fixture" | "builtin-local" | "graphify-compatible";
  maxFileBytes?: number;
  maxFiles?: number;
  maxEdges?: number;
}
```

Default behavior is equivalent to:

| Field            |   Default | Rationale                                                                                    |
| ---------------- | --------: | -------------------------------------------------------------------------------------------- |
| `enabled`        |   `false` | Prevents private repository indexing from being activated implicitly.                        |
| `defaultRuntime` | `fixture` | Keeps SO-P1-005 in evaluation mode until a production graph engine passes later gates.       |
| `maxFileBytes`   | `250,000` | Limits per-file indexing scope for local evaluation runs.                                    |
| `maxFiles`       |   `2,000` | Prevents unbounded fixture ingestion while still allowing representative repository samples. |
| `maxEdges`       |  `20,000` | Bounds in-memory graph growth during evaluation.                                             |

## Native TaskFlow State

A repository graph evaluation run records `RepositoryKnowledgeGraphRunState` in the TaskFlow `stateJson`. The state includes the policy version, runtime label, preservation rule IDs, privacy boundary, indexed file metadata, graph nodes, graph edges, query results, and benchmark entries. It intentionally excludes raw source content from persisted flow state.

The required preservation rules are:

| Rule                             | Purpose                                                                              |
| -------------------------------- | ------------------------------------------------------------------------------------ |
| `preserve-agent-runtime`         | The adapter does not replace the OpenClaw agent runtime.                             |
| `preserve-task-ledger`           | All evaluation state remains visible through OpenClaw-native task-flow records.      |
| `preserve-developer-workflow`    | Repository navigation remains advisory and does not mutate developer workflows.      |
| `preserve-repository-boundary`   | Indexed files must resolve inside approved local roots.                              |
| `preserve-file-access-boundary`  | The adapter receives explicit source-file fixtures and does not broaden file access. |
| `preserve-secret-boundary`       | The adapter does not add credential handling or remote graph calls.                  |
| `preserve-local-data-boundary`   | Repository graph data is treated as local-only.                                      |
| `preserve-citation-traceability` | Answers preserve source path, line, offset, node, and edge evidence.                 |

## Operator Workflow

A safe evaluation flow follows this sequence:

1. Enable `agents.defaults.experimental.sentraOsRepositoryKnowledgeGraph.enabled` only in a controlled development or evaluation profile.
2. Create a managed repository graph evaluation run with an explicit `ownerKey`, `goal`, runtime label, and approved local roots.
3. Index only source-file fixtures whose paths resolve inside the approved roots.
4. Review the recorded benchmark and graph metadata in the native TaskFlow state.
5. Ask code-location questions and verify that returned citations point to the expected files, line numbers, snippets, node IDs, and edge IDs.
6. Finish the flow when evaluation is complete, fail it with a blocked summary if privacy or repository-boundary checks fail, or cancel it through the existing OpenClaw cancellation path.

## Validation

Focused validation was added in `src/sentraos/repository-knowledge-graph-adapter.test.ts`. The tests cover disabled defaults, feature flag resolution, approved-root enforcement, graph construction, source-file metadata, symbol and import edges, citation-producing queries, metadata-only flow state, benchmark recording, terminal lifecycle helpers, and cancellation delegation.

The focused SO-P1-005 Vitest file and the combined SentraOS focused suite both exited successfully. The touched-file formatting check passed. Touched-scope TypeScript validation did not report diagnostics for `repository-knowledge-graph-adapter.ts` or `repository-knowledge-graph-adapter.test.ts`; the broader repository type-check remains blocked by unrelated pre-existing diagnostics outside the SO-P1-005 touched scope, consistent with the current P1 validation baseline.
