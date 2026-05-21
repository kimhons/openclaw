import { describe, expect, it } from "vitest";
import { getTaskFlowById, resetTaskFlowRegistryForTests } from "../tasks/task-flow-registry.js";
import { resetTaskRegistryForTests } from "../tasks/task-registry.js";
import { withTempDir } from "../test-helpers/temp-dir.js";
import {
  AGENTIC_VIDEO_EVALUATION_ADAPTER_CONTROLLER_ID,
  AGENTIC_VIDEO_REQUIRED_PRESERVATION_RULE_IDS,
  cancelAgenticVideoEvaluationRun,
  createAgenticVideoEvaluationProfile,
  createAgenticVideoEvaluationRun,
  evaluateAgenticVideoPlan,
  failAgenticVideoEvaluationRun,
  finishAgenticVideoEvaluationRun,
  isAgenticVideoEvaluationEnabled,
  recordAgenticVideoBoundaryCheck,
  recordAgenticVideoPlan,
  resolveAgenticVideoEvaluationFeatureFlag,
  type AgenticVideoPlan,
} from "./agentic-video-evaluation-adapter.js";

async function withAgenticVideoStateDir(run: () => Promise<void>): Promise<void> {
  const originalStateDir = process.env.OPENCLAW_STATE_DIR;
  await withTempDir({ prefix: "openclaw-sentraos-agentic-video-" }, async (stateDir) => {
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

const fixturePlan: AgenticVideoPlan = {
  planId: "launch-teaser-plan",
  title: "Launch teaser storyboard",
  mode: "generate",
  prompt: "Create a concise launch teaser with a calm product walkthrough and no external assets.",
  scenes: [
    {
      sceneId: "scene-1",
      prompt: "Wide shot of the desktop agent opening a local repository dashboard.",
      durationSeconds: 4,
      camera: "wide",
      motion: "slow push-in",
    },
    {
      sceneId: "scene-2",
      prompt: "Close-up of the operator approving a metadata-only evaluation card.",
      durationSeconds: 5,
      camera: "close-up",
      motion: "static",
    },
  ],
  estimatedRenderSeconds: 9,
  createdAt: 1_100,
};

describe("SentraOS agentic video evaluation adapter", () => {
  it("keeps the ViMax-style agentic video evaluation boundary disabled by default", () => {
    expect(isAgenticVideoEvaluationEnabled()).toBe(false);
    expect(resolveAgenticVideoEvaluationFeatureFlag()).toEqual({
      enabled: false,
      defaultRuntime: "fixture",
      allowProviderExecution: false,
      maxStoryboardScenes: 12,
      maxEstimatedRenderSeconds: 45,
      maxInputAssetBytes: 52_428_800,
    });
    expect(
      createAgenticVideoEvaluationProfile({
        ownerKey: "agent:main:main",
        goal: "Evaluate ViMax-style video generation",
      }),
    ).toEqual({
      controllerId: AGENTIC_VIDEO_EVALUATION_ADAPTER_CONTROLLER_ID,
      policyVersion: "sentraos-agentic-video-policy-v1",
      ownerKey: "agent:main:main",
      goal: "Evaluate ViMax-style video generation",
      requesterOrigin: undefined,
      enabled: false,
      defaultRuntime: "fixture",
      allowProviderExecution: false,
      maxStoryboardScenes: 12,
      maxEstimatedRenderSeconds: 45,
      maxInputAssetBytes: 52_428_800,
    });
    expect(() =>
      createAgenticVideoEvaluationRun({
        ownerKey: "agent:main:main",
        goal: "Evaluate ViMax-style video generation",
      }),
    ).toThrow("SentraOS agentic video evaluation adapter is disabled");
  });

  it("resolves explicit feature flag overrides without enabling provider execution by default", () => {
    expect(
      resolveAgenticVideoEvaluationFeatureFlag({
        sentraOsAgenticVideoEvaluation: {
          enabled: true,
          defaultRuntime: "vimax-compatible",
          allowProviderExecution: true,
          maxStoryboardScenes: 6,
          maxEstimatedRenderSeconds: 20,
          maxInputAssetBytes: 1_024,
        },
      }),
    ).toEqual({
      enabled: true,
      defaultRuntime: "vimax-compatible",
      allowProviderExecution: true,
      maxStoryboardScenes: 6,
      maxEstimatedRenderSeconds: 20,
      maxInputAssetBytes: 1_024,
    });
  });

  it("creates enabled runs as native TaskFlows with metadata-only privacy boundaries", async () => {
    await withAgenticVideoStateDir(async () => {
      const flow = createAgenticVideoEvaluationRun({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Evaluate agentic video extension boundary",
        runtime: "vimax-compatible",
        requesterOrigin: {
          channel: "notifychat",
          to: "notifychat:agentic-video",
        },
        createdAt: 1_120,
      });

      expect(flow.controllerId).toBe(AGENTIC_VIDEO_EVALUATION_ADAPTER_CONTROLLER_ID);
      expect(flow.syncMode).toBe("managed");
      expect(flow.status).toBe("queued");
      expect(flow.currentStep).toBe("agentic-video-evaluation-created");
      expect(flow.stateJson).toEqual({
        policyVersion: "sentraos-agentic-video-policy-v1",
        runtime: "vimax-compatible",
        mode: "fixture-media-boundary-evaluation",
        preservationRuleIds: AGENTIC_VIDEO_REQUIRED_PRESERVATION_RULE_IDS,
        privacy: {
          metadataOnly: true,
          providerExecution: false,
          mediaPipelineLoaded: false,
          rawPromptsStoredInFlow: false,
          rawAssetsStoredInFlow: false,
          remoteTransfer: false,
        },
        gates: {
          providerExecutionAllowed: false,
          securityReviewPassed: false,
          resourceBudgetPassed: false,
          licenseReviewPassed: false,
          maxStoryboardScenes: 12,
          maxEstimatedRenderSeconds: 45,
          maxInputAssetBytes: 52_428_800,
        },
        plans: [],
        evaluations: [],
        boundaryChecks: [],
        benchmarks: [],
      });
      expect(getTaskFlowById(flow.flowId)?.controllerId).toBe(
        AGENTIC_VIDEO_EVALUATION_ADAPTER_CONTROLLER_ID,
      );
    });
  });

  it("records sanitized metadata-only plans without loading provider media pipelines or raw prompts", async () => {
    await withAgenticVideoStateDir(async () => {
      const flow = createAgenticVideoEvaluationRun({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Evaluate metadata-only storyboard",
      });

      const { evaluation, benchmark, update } = recordAgenticVideoPlan({
        flowId: flow.flowId,
        plan: fixturePlan,
        updatedAt: 1_130,
      });

      expect(update.applied).toBe(true);
      expect(evaluation).toMatchObject({
        riskClass: "metadata_only",
        decision: "allow_metadata_evaluation",
        providerExecutionBlocked: true,
        executable: false,
      });
      expect(benchmark).toEqual({
        plansEvaluated: 1,
        scenesEvaluated: 2,
        sourceAssetsEvaluated: 0,
        estimatedRenderSeconds: 9,
        aggregateInputAssetBytes: 0,
        providerExecutions: 0,
        mediaPipelineLoaded: false,
        storageMode: "metadata-only-fixture",
        measuredAt: 1_130,
      });

      const stored = getTaskFlowById(flow.flowId);
      const storedState = JSON.stringify(stored?.stateJson);
      expect(stored?.currentStep).toBe("agentic-video-plan-evaluated");
      expect(stored?.stateJson).toMatchObject({
        privacy: {
          metadataOnly: true,
          providerExecution: false,
          mediaPipelineLoaded: false,
          rawPromptsStoredInFlow: false,
          rawAssetsStoredInFlow: false,
          remoteTransfer: false,
        },
        plans: [
          {
            planId: "launch-teaser-plan",
            title: "Launch teaser storyboard",
            mode: "generate",
            promptDigest: expect.stringMatching(/^fnv1a32:/u),
            promptTermCount: expect.any(Number),
            scenes: expect.arrayContaining([
              expect.objectContaining({
                sceneId: "scene-1",
                promptDigest: expect.stringMatching(/^fnv1a32:/u),
                promptTermCount: expect.any(Number),
              }),
            ]),
          },
        ],
        benchmarks: [
          expect.objectContaining({ mediaPipelineLoaded: false, providerExecutions: 0 }),
        ],
      });
      expect(storedState).not.toContain("calm product walkthrough");
      expect(storedState).not.toContain("opening a local repository dashboard");
    });
  });

  it("requires review for remote assets, policy-sensitive scenes, and resource-heavy plans", async () => {
    await withAgenticVideoStateDir(async () => {
      const remoteAssetFlow = createAgenticVideoEvaluationRun({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Evaluate remote asset boundary",
      });
      const remoteAsset = recordAgenticVideoPlan({
        flowId: remoteAssetFlow.flowId,
        plan: {
          ...fixturePlan,
          planId: "remote-asset-plan",
          sourceAssets: [
            {
              assetId: "remote-reference-1",
              role: "reference_video",
              sourceKind: "remote_url",
              mimeType: "video/mp4",
              byteLength: 1024,
            },
          ],
        },
      });
      expect(remoteAsset.evaluation).toMatchObject({
        riskClass: "remote_asset",
        decision: "requires_security_review",
        providerExecutionBlocked: true,
      });

      const policyFlow = createAgenticVideoEvaluationRun({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Evaluate policy-sensitive boundary",
      });
      const policySensitive = recordAgenticVideoPlan({
        flowId: policyFlow.flowId,
        plan: {
          ...fixturePlan,
          planId: "policy-sensitive-plan",
          scenes: [
            {
              sceneId: "scene-sensitive",
              prompt: "Generate a policy sensitive scene for review only.",
              riskHints: ["policy_sensitive"],
            },
          ],
        },
      });
      expect(policySensitive.evaluation).toMatchObject({
        riskClass: "policy_sensitive",
        decision: "requires_security_review",
        providerExecutionBlocked: true,
      });

      const resourceFlow = createAgenticVideoEvaluationRun({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Evaluate resource boundary",
        experimental: {
          sentraOsAgenticVideoEvaluation: {
            enabled: true,
            maxStoryboardScenes: 1,
            maxEstimatedRenderSeconds: 5,
            maxInputAssetBytes: 512,
          },
        },
      });
      const resourceHeavy = recordAgenticVideoPlan({
        flowId: resourceFlow.flowId,
        plan: fixturePlan,
      });
      expect(resourceHeavy.evaluation).toMatchObject({
        riskClass: "resource_heavy",
        decision: "requires_resource_review",
        providerExecutionBlocked: true,
      });
    });
  });

  it("keeps provider execution behind all gates plus explicit approval even when configured", () => {
    const gatedEvaluation = evaluateAgenticVideoPlan({
      plan: {
        planId: "approved-metadata-plan",
        title: "Approved metadata plan",
        mode: "generate",
        promptDigest: "fnv1a32:00000001",
        promptTermCount: 3,
        scenes: [
          {
            sceneId: "scene-1",
            promptDigest: "fnv1a32:00000002",
            promptTermCount: 4,
            durationSeconds: 4,
            riskHints: [],
          },
        ],
        sourceAssets: [],
        estimatedRenderSeconds: 4,
        outputAudio: false,
        watermark: false,
        createdAt: 1_140,
      },
      gates: {
        providerExecutionAllowed: true,
        securityReviewPassed: true,
        resourceBudgetPassed: true,
        licenseReviewPassed: true,
        maxStoryboardScenes: 12,
        maxEstimatedRenderSeconds: 45,
        maxInputAssetBytes: 52_428_800,
      },
    });

    expect(gatedEvaluation).toMatchObject({
      riskClass: "provider_execution",
      decision: "requires_approval",
      providerExecutionBlocked: false,
      approvalRequired: true,
      executable: false,
    });
  });

  it("records boundary checks and finishes, fails, and cancels through native lifecycle helpers", async () => {
    await withAgenticVideoStateDir(async () => {
      const boundaryFlow = createAgenticVideoEvaluationRun({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Record boundary check",
      });
      const boundaryUpdate = recordAgenticVideoBoundaryCheck({
        flowId: boundaryFlow.flowId,
        check: {
          checkId: "no-provider-imports",
          passed: true,
          summary: "Adapter stores metadata and never imports provider implementations.",
          recordedAt: 1_150,
        },
        updatedAt: 1_150,
      });
      expect(boundaryUpdate.applied).toBe(true);
      expect(getTaskFlowById(boundaryFlow.flowId)?.stateJson).toMatchObject({
        boundaryChecks: [
          {
            checkId: "no-provider-imports",
            passed: true,
            recordedAt: 1_150,
          },
        ],
      });

      const finishFlow = createAgenticVideoEvaluationRun({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Finish agentic video evaluation",
      });
      const finished = finishAgenticVideoEvaluationRun({
        flowId: finishFlow.flowId,
        endedAt: 1_160,
      });
      expect(finished.applied).toBe(true);
      expect(getTaskFlowById(finishFlow.flowId)?.status).toBe("succeeded");

      const failFlow = createAgenticVideoEvaluationRun({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Fail agentic video evaluation",
      });
      const failed = failAgenticVideoEvaluationRun({
        flowId: failFlow.flowId,
        error: "fixture policy review failed",
        endedAt: 1_170,
      });
      expect(failed.applied).toBe(true);
      expect(getTaskFlowById(failFlow.flowId)?.status).toBe("failed");

      const cancelFlow = createAgenticVideoEvaluationRun({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Cancel agentic video evaluation",
      });
      const cancelled = await cancelAgenticVideoEvaluationRun({
        cfg: {} as never,
        flowId: cancelFlow.flowId,
      });
      expect(cancelled.found).toBe(true);
      expect(cancelled.cancelled).toBe(true);
      expect(getTaskFlowById(cancelFlow.flowId)?.status).toBe("cancelled");
    });
  });
});
