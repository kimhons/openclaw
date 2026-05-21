# SO-P1-004 — LEANN-Style Local RAG Index Adapter

## Status

**Complete.** SO-P1-004 adds a preservation-first, disabled-by-default SentraOS local RAG index adapter for private desktop knowledge retrieval. The adapter is intentionally implemented as a **local-only evaluation and compatibility layer**, not as a replacement for OpenClaw memory, file access, task execution, or approval boundaries.

## Implementation Summary

The implementation lives in `src/sentraos/local-rag-index-adapter.ts` and exposes a native managed TaskFlow lifecycle for local RAG evaluation runs. Operators can create an evaluation run, index approved local document fixtures, execute citation-producing queries, record benchmark metadata, finish or fail the evaluation, and cancel through OpenClaw’s existing flow cancellation path.

The adapter is guarded by `agents.defaults.experimental.sentraOsLocalRagIndexAdapter` and remains disabled by default. Its runtime labels are `fixture`, `builtin-local`, and `leann-compatible`, allowing OpenClaw to evaluate LEANN-style behavior without loading an external indexer into the core runtime.

| Concern               | SO-P1-004 Behavior                                                                                                                           |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime ownership     | Uses OpenClaw-native managed TaskFlow records through `createManagedTaskFlow`; no parallel task ledger is created.                           |
| Feature gating        | Requires `agents.defaults.experimental.sentraOsLocalRagIndexAdapter.enabled === true` before evaluation runs can be created.                 |
| Privacy posture       | Records `localOnly: true`, `remoteTransfer: false`, and `rawContentStoredInFlow: false` in flow state.                                       |
| File boundary         | Requires at least one approved local root and rejects documents outside those roots.                                                         |
| Memory boundary       | Does not replace existing memory search or memory persistence; the adapter stores metadata, citations, and benchmark summaries only.         |
| Citation traceability | Query results include document IDs, paths, chunk IDs, offsets, snippets, and scores.                                                         |
| Benchmark evidence    | Records document count, total bytes, chunk count, indexed term count, build latency, query latency, estimated index bytes, and storage mode. |
| Cancellation          | Delegates to `cancelFlowById` after verifying that the flow is managed by the local RAG adapter.                                             |

## Feature Flag

The new configuration field is part of the agent defaults experimental block:

```ts
agents.defaults.experimental.sentraOsLocalRagIndexAdapter?: {
  enabled?: boolean;
  defaultRuntime?: "fixture" | "builtin-local" | "leann-compatible";
  maxIndexedBytes?: number;
  maxSnippetChars?: number;
  maxResults?: number;
}
```

Default behavior is equivalent to:

| Field             |     Default | Rationale                                                                         |
| ----------------- | ----------: | --------------------------------------------------------------------------------- |
| `enabled`         |     `false` | Prevents private desktop indexing from being activated implicitly.                |
| `defaultRuntime`  |   `fixture` | Keeps SO-P1-004 in evaluation mode until a production indexer passes later gates. |
| `maxIndexedBytes` | `2,000,000` | Limits local evaluation storage and prevents unbounded fixture indexing.          |
| `maxSnippetChars` |       `500` | Keeps citation snippets useful without storing large raw extracts in flow state.  |
| `maxResults`      |         `5` | Provides predictable retrieval output for tests and operator review.              |

## Native TaskFlow State

A local RAG evaluation run records `LocalRagIndexAdapterRunState` in the TaskFlow `stateJson`. The state includes the policy version, runtime label, preservation rule IDs, privacy boundary, indexed document metadata, chunk metadata, query results, and benchmark entries. It intentionally excludes raw document content from persisted flow state.

The required preservation rules are:

| Rule                             | Purpose                                                                         |
| -------------------------------- | ------------------------------------------------------------------------------- |
| `preserve-agent-runtime`         | The adapter does not replace the OpenClaw agent runtime.                        |
| `preserve-task-ledger`           | All evaluation state remains visible through OpenClaw-native task-flow records. |
| `preserve-file-access-boundary`  | Documents must be inside approved local roots.                                  |
| `preserve-memory-boundary`       | Existing memory components are not bypassed or replaced.                        |
| `preserve-secret-boundary`       | The adapter does not add credential handling or remote index calls.             |
| `preserve-local-data-boundary`   | Private desktop data is treated as local-only.                                  |
| `preserve-citation-traceability` | Retrieval outputs preserve source path and offset evidence.                     |

## Operator Workflow

A safe evaluation flow follows this sequence:

1. Enable `agents.defaults.experimental.sentraOsLocalRagIndexAdapter.enabled` only in a controlled development or evaluation profile.
2. Create a managed local RAG evaluation run with an explicit `ownerKey`, `goal`, runtime label, and approved local roots.
3. Index only documents whose paths resolve inside the approved roots.
4. Review the recorded benchmark and document metadata in the native TaskFlow state.
5. Run citation-producing queries and verify that returned snippets, offsets, scores, and paths meet expected behavior.
6. Finish the flow when evaluation is complete, fail it with a blocked summary if privacy or storage limits are exceeded, or cancel it through the existing OpenClaw cancellation path.

## Validation

Focused validation was added in `src/sentraos/local-rag-index-adapter.test.ts`. The tests cover disabled defaults, feature flag resolution, approved-root enforcement, byte-limit enforcement, local indexing metadata, citation retrieval, metadata-only flow state, benchmark recording, terminal lifecycle helpers, and cancellation delegation.

The focused SO-P1-004 Vitest file and the combined SentraOS focused suite both exited successfully. The scoped patch-format check also passed. The broader optimized repository type-check remains blocked by unrelated pre-existing diagnostics outside the SO-P1-004 touched scope, consistent with the current P1 validation baseline.
