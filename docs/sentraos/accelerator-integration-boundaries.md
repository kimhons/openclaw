# SentraOS Accelerator Integration Boundaries

This document defines the first production boundaries for importing open-source accelerators while maintaining OpenClaw as the core agent system. The boundary model is intentionally preservation-first: imported systems can improve user experience, retrieval, routing, research execution, video generation, and desktop control, but they must remain subordinate to OpenClaw’s task registry, approval model, secret handling, and runtime controls.

## Universal boundary requirements

| Boundary          | Requirement                                                                                                                                       | Production acceptance signal                                                                                            |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Runtime ownership | OpenClaw remains the default owner of agent start, progress, cancellation, completion, and terminal summaries.                                    | Disabling a SentraOS accelerator leaves OpenClaw’s existing agent behavior unchanged.                                   |
| Task visibility   | Accelerator work must become visible as native task records or task-flow steps.                                                                   | Operators can inspect labels, status, progress, terminal states, and errors through the existing task system.           |
| Approval safety   | External mutations such as posting, purchasing, file upload, desktop control, and browser actions must use existing approval semantics.           | Sensitive operations are denial-safe and cannot proceed through direct accelerator calls.                               |
| Secret safety     | Imported code receives only explicit, least-privilege credentials through approved secret-resolution boundaries.                                  | No provider keys, OAuth tokens, or connector credentials appear in prompts, logs, task summaries, or accelerator state. |
| Local privacy     | Retrieval, knowledge graph, and memory accelerators treat local files, embeddings, indexes, screenshots, and generated artifacts as private data. | Storage, deletion, export, and fallback behavior are documented before enablement.                                      |

## CopilotKit-style embedded copilot UX

CopilotKit-style UX is allowed as a **feature-gated adapter** for in-app copilot surfaces. It must not become the system of record for conversations, tasks, approvals, or tool execution. The adapter should translate UI actions into OpenClaw-approved commands, task-flow starts, or channel-safe replies.

| Concern         | Boundary decision                                                                                                    |
| --------------- | -------------------------------------------------------------------------------------------------------------------- |
| Chat state      | UI-local chat state may exist for display, but durable work belongs in OpenClaw’s native task ledger.                |
| Actions         | Buttons, suggestions, and tool calls must map to approved OpenClaw action descriptors.                               |
| Output delivery | Final user-visible outputs should use existing channel-safe delivery semantics when they leave the embedded surface. |
| Rollback        | Feature flag can disable the embedded copilot without changing default CLI, channel, or desktop agent behavior.      |

## LEANN-style local RAG boundary

Local RAG can accelerate private desktop context retrieval, but it must be isolated from the agent runtime. The adapter should own indexing and query translation, while OpenClaw owns task state and permission checks.

| Concern   | Boundary decision                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------------------------- |
| Ingestion | Only user-approved paths or workspace-scoped files may be indexed.                                                  |
| Storage   | Index location, retention, and deletion must be documented and controlled by local settings.                        |
| Querying  | Queries should return cited snippets or file references rather than silently injecting broad private context.       |
| Fallback  | If the index is unavailable, agent execution continues with a degraded context path instead of failing the runtime. |

## Graphify-style knowledge graph boundary

Knowledge graph support is useful for repository intelligence and code navigation. It should operate as an optional local analysis adapter that cites files and graph edges, not as an opaque replacement for developer reasoning.

| Concern   | Boundary decision                                                                    |
| --------- | ------------------------------------------------------------------------------------ |
| Scope     | Initial scope is repository files, schemas, scripts, docs, and project metadata.     |
| Citations | Answers must cite local source files or graph nodes so developers can verify claims. |
| Updates   | Ingestion work should appear as task records and avoid blocking normal agent use.    |
| Privacy   | Graphs stay local unless an explicit export path is approved.                        |

## LiteLLM and LangGraph boundary

Routing and durable execution are P0 design areas, but runtime dependencies should not be forced immediately. SentraOS first defines deterministic routing and preservation interfaces. Concrete LiteLLM or LangGraph integration should be added only after feature flags, secret handling, provider fallback, task visibility, and cancellation behavior are validated.

## Multimodal desktop and video boundary

UI-TARS/Agent TARS and ViMax-style accelerators require stricter sandbox and approval treatment because they can affect visual context, desktop actions, large generated artifacts, and potentially external services. They remain evaluation-harness candidates until resource controls, screenshot privacy, output approval, and rollback behavior are demonstrated.
