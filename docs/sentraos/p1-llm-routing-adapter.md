# SentraOS P1 LLM Routing Adapter

The SentraOS P1 routing adapter introduces a concrete, disabled-by-default bridge between the existing OpenClaw model-selection path and the SentraOS three-level routing policy. The adapter does **not** replace OpenClaw’s agent runtime, task registry, session store, model visibility policy, or operator override semantics. It only proposes a configured model reference after OpenClaw has established its current provider/model selection, and OpenClaw still validates the proposed target through the existing visibility policy before it can be used.

## Configuration Surface

The adapter is controlled through the existing `agents.defaults.experimental` configuration object.

```ts
{
  agents: {
    defaults: {
      experimental: {
        sentraOsLlmRouting: {
          enabled: true,
          intent: "chat",
          fastModel: "openai/gpt-4.1-mini",
          balancedModel: "openai/gpt-4.1",
          deepModel: "openai/o3",
          preserveStoredOverrides: true
        }
      }
    }
  }
}
```

When `enabled` is omitted or `false`, the adapter returns a non-applied decision and preserves the existing OpenClaw selection. When `enabled` is `true`, the adapter maps SentraOS reasoning levels to the configured `fastModel`, `balancedModel`, or `deepModel` reference, but only when there is no explicit per-run override and, by default, no stored session override.

## Preservation Rules

| Rule                           | Behavior                                                                                                            |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| Disabled by default            | Existing OpenClaw behavior is unchanged unless `sentraOsLlmRouting.enabled` is explicitly set to `true`.            |
| Explicit override preservation | Per-run provider/model overrides remain authoritative and prevent SentraOS routing from applying.                   |
| Stored override preservation   | Session model overrides remain authoritative by default through `preserveStoredOverrides: true`.                    |
| Visibility-policy enforcement  | A SentraOS target model is applied only after OpenClaw’s existing model visibility policy allows it.                |
| Runtime preservation           | The adapter only changes provider/model selection; execution remains inside OpenClaw’s existing agent command path. |

## Implementation Files

| File                                        | Purpose                                                                                                                                   |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `src/config/types.agent-defaults.ts`        | Adds the typed experimental `sentraOsLlmRouting` flag and optional model refs.                                                            |
| `src/sentraos/llm-routing-adapter.ts`       | Encapsulates the opt-in routing decision and override-preservation logic.                                                                 |
| `src/agents/agent-command.ts`               | Wires the adapter into model selection behind the flag and model visibility policy.                                                       |
| `src/sentraos/accelerator-registry.test.ts` | Adds focused coverage for disabled defaults, fast/deep model selection, explicit override preservation, and stored override preservation. |

## Next Step

The next production slice should add a small operator-facing task or CLI inspection command that reports the current SentraOS routing decision for a session without running an agent. That will let the team validate rollout behavior before enabling the adapter in real workflows.
