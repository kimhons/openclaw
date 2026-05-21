# SentraOS P0 OpenClaw Preservation Spine

SentraOS should reduce production time by **maintaining OpenClaw’s existing agent system** and importing accelerator projects through controlled wrappers. The first implementation step therefore adds a preservation contract, an accelerator registry, and a routing policy. These artifacts make the import sequence explicit before runtime dependencies such as CopilotKit, LiteLLM, LangGraph, local RAG, knowledge graph indexing, video generation, or multimodal desktop control are added.

## Implemented foundation

| Artifact                   | Location                                               | Purpose                                                                                                                                                                                      |
| -------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Preservation contract      | `src/sentraos/openclaw-agent-preservation-contract.ts` | Defines non-negotiable controls that imported accelerators must preserve, including the agent runtime, native task ledger, approvals, secrets, plugin boundaries, and local data boundaries. |
| Accelerator registry       | `src/sentraos/accelerator-registry.ts`                 | Records each candidate accelerator, its production priority, integration mode, security gate, license posture, preserved controls, import decision, and production gate.                     |
| Three-level routing policy | `src/sentraos/llm-routing-policy.ts`                   | Provides a deterministic interface for `fast`, `balanced`, and `deep` reasoning decisions without replacing OpenClaw’s default runtime.                                                      |
| Targeted validation        | `src/sentraos/accelerator-registry.test.ts`            | Verifies the P0 import spine, preservation rules, accelerator registry health, and routing-control behavior.                                                                                 |

## Preservation-first import rule

> Every SentraOS accelerator must be imported as a wrapper, adapter, optional plugin, documentation gate, or evaluation harness until it has passed compatibility, security, licensing, and task-ledger review. No accelerator may silently replace OpenClaw’s current agent runtime.

## P0 import spine

| P0 area             | Accelerator                 | Current implementation stance                             | Gate before runtime dependency                                                                               |
| ------------------- | --------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Embedded copilot UX | CopilotKit                  | Feature-gated UX adapter candidate.                       | UI actions must map to approved OpenClaw actions and native task records.                                    |
| LLM routing         | LiteLLM                     | Routing interface first, dependency later.                | Provider secrets must remain behind OpenClaw secret boundaries and current defaults must work when disabled. |
| Durable execution   | LangGraph                   | Durability concepts mapped onto OpenClaw task flow first. | Durable flows must remain inspectable and cancellable through the native task ledger.                        |
| Security controls   | OWASP LLM security baseline | Documentation control and registry gate.                  | Every accelerator row must declare a security gate, preserved controls, and production gate.                 |

## Next implementation step

The next step is to bind these interfaces to OpenClaw’s visible task workflows and operator UX. That means adding CLI or status surfaces that can list SentraOS accelerator readiness, show which controls are preserved, and report whether an accelerator is still blocked by license, dependency, secret, or sandbox review.
