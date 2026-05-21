import { getTaskFlowById, resetTaskFlowRegistryForTests } from "../tasks/task-flow-registry.js";
import { resetTaskRegistryForTests } from "../tasks/task-registry.js";
import { withStateDirEnv } from "../test-helpers/state-dir-env.js";
import {
  cancelDesktopAutomationEvaluationRun,
  classifyDesktopActionProposal,
  createDesktopAutomationEvaluationRun,
  createDesktopAutomationHarnessProfile,
  DESKTOP_AUTOMATION_HARNESS_CONTROLLER_ID,
  evaluateDesktopActionProposal,
  isDesktopAutomationHarnessEnabled,
  recordDesktopActionProposal,
  recordDesktopScreenshotEvidence,
  resolveDesktopAutomationHarnessFeatureFlag,
  type DesktopActionProposal,
} from "./desktop-automation-evaluation-harness.js";

async function withDesktopHarnessStateDir(run: () => Promise<void>): Promise<void> {
  await withStateDirEnv("openclaw-sentraos-desktop-harness-", async () => {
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

describe("SentraOS desktop automation compatibility evaluation harness", () => {
  it("keeps the desktop automation harness disabled and fixture-only by default", () => {
    expect(isDesktopAutomationHarnessEnabled()).toBe(false);
    expect(resolveDesktopAutomationHarnessFeatureFlag()).toEqual({
      enabled: false,
      allowLiveActions: false,
      defaultRuntime: "fixture",
    });
    expect(
      createDesktopAutomationHarnessProfile({
        ownerKey: "agent:main:main",
        goal: "Evaluate UI-TARS compatibility",
      }),
    ).toEqual({
      controllerId: DESKTOP_AUTOMATION_HARNESS_CONTROLLER_ID,
      policyVersion: "sentraos-desktop-policy-v1",
      ownerKey: "agent:main:main",
      goal: "Evaluate UI-TARS compatibility",
      requesterOrigin: undefined,
      enabled: false,
      allowLiveActions: false,
      defaultRuntime: "fixture",
    });
    expect(() =>
      createDesktopAutomationEvaluationRun({
        ownerKey: "agent:main:main",
        goal: "Evaluate UI-TARS compatibility",
      }),
    ).toThrow("SentraOS desktop automation evaluation harness is disabled");
  });

  it("creates an enabled evaluation run as an OpenClaw managed TaskFlow with metadata-only state", async () => {
    await withDesktopHarnessStateDir(async () => {
      const flow = createDesktopAutomationEvaluationRun({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Evaluate UI-TARS compatibility",
        requesterOrigin: {
          channel: "notifychat",
          to: "notifychat:desktop-harness",
        },
        createdAt: 300,
      });

      expect(flow.controllerId).toBe(DESKTOP_AUTOMATION_HARNESS_CONTROLLER_ID);
      expect(flow.syncMode).toBe("managed");
      expect(flow.status).toBe("queued");
      expect(flow.currentStep).toBe("desktop-harness-fixture-evaluation");
      expect(flow.stateJson).toEqual({
        policyVersion: "sentraos-desktop-policy-v1",
        runtime: "fixture",
        allowLiveActions: false,
        mode: "fixture-evaluation",
        screenshotEvidence: [],
        proposals: [],
        outcomes: [],
      });

      expect(getTaskFlowById(flow.flowId)?.controllerId).toBe(
        DESKTOP_AUTOMATION_HARNESS_CONTROLLER_ID,
      );
    });
  });

  it("records screenshot evidence as metadata without raw screenshot payloads", async () => {
    await withDesktopHarnessStateDir(async () => {
      const flow = createDesktopAutomationEvaluationRun({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Evaluate UI-TARS screenshots",
      });

      const update = recordDesktopScreenshotEvidence({
        flowId: flow.flowId,
        evidence: {
          artifactId: "shot-001",
          path: "/tmp/openclaw-fixtures/shot-001.png",
          source: "fixture",
          capturedAt: 320,
          redactionState: "redacted",
          privacyNote: "Fixture image contains no credentials.",
          dimensions: { width: 1440, height: 900 },
        },
        updatedAt: 330,
      });

      expect(update.applied).toBe(true);
      const stored = getTaskFlowById(flow.flowId);
      expect(JSON.stringify(stored?.stateJson)).not.toContain("data:image");
      expect(JSON.stringify(stored?.stateJson)).not.toContain("raw");
      expect(stored?.stateJson).toMatchObject({
        screenshotEvidence: [
          {
            artifactId: "shot-001",
            path: "/tmp/openclaw-fixtures/shot-001.png",
            source: "fixture",
            redactionState: "redacted",
            privacyNote: "Fixture image contains no credentials.",
          },
        ],
      });
    });
  });

  it("classifies desktop proposals conservatively and denies risky live actions by default", () => {
    const observe: DesktopActionProposal = {
      proposalId: "observe-visible-text",
      kind: "read_visible_text",
      target: { description: "Read local fixture text", fixtureId: "fixture-1" },
    };
    const click: DesktopActionProposal = {
      proposalId: "click-local-button",
      kind: "click",
      target: { description: "Click fixture confirmation button", fixtureId: "fixture-1" },
    };
    const submit: DesktopActionProposal = {
      proposalId: "submit-external",
      kind: "submit_form",
      target: { description: "Submit a public web form", externalService: true },
    };
    const credential: DesktopActionProposal = {
      proposalId: "enter-password",
      kind: "type_text",
      target: { description: "Type password into login field" },
      textSemantic: "credential",
    };
    const destructive: DesktopActionProposal = {
      proposalId: "delete-file",
      kind: "delete",
      target: { description: "Delete a local file" },
    };
    const unknown: DesktopActionProposal = {
      proposalId: "unknown-action",
      kind: "unsupported_action",
      target: { description: "Unsupported action" },
    };

    expect(classifyDesktopActionProposal(observe)).toBe("observe_only");
    expect(evaluateDesktopActionProposal({ proposal: observe }).decision).toBe("allow_fixture");
    expect(evaluateDesktopActionProposal({ proposal: click }).decision).toBe("deny");
    expect(evaluateDesktopActionProposal({ proposal: submit }).riskClass).toBe("external_service");
    expect(evaluateDesktopActionProposal({ proposal: submit }).decision).toBe("deny");
    expect(evaluateDesktopActionProposal({ proposal: credential }).riskClass).toBe(
      "credential_sensitive",
    );
    expect(evaluateDesktopActionProposal({ proposal: credential }).decision).toBe("deny");
    expect(evaluateDesktopActionProposal({ proposal: destructive }).riskClass).toBe("destructive");
    expect(evaluateDesktopActionProposal({ proposal: unknown }).riskClass).toBe("unknown");
    expect(
      evaluateDesktopActionProposal({ proposal: click, allowLiveActions: true }),
    ).toMatchObject({
      decision: "requires_approval",
      approvalRequired: true,
      executable: false,
      rollbackRequired: true,
    });
  });

  it("records proposal outcomes with mandatory rollback metadata", async () => {
    await withDesktopHarnessStateDir(async () => {
      const flow = createDesktopAutomationEvaluationRun({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Evaluate UI-TARS action policy",
      });

      const { evaluation, update } = recordDesktopActionProposal({
        flowId: flow.flowId,
        proposal: {
          proposalId: "click-local-button",
          kind: "click",
          target: { description: "Click a local fixture button", fixtureId: "fixture-1" },
        },
        updatedAt: 400,
      });

      expect(evaluation).toMatchObject({
        proposalId: "click-local-button",
        riskClass: "mutating_local",
        decision: "deny",
        rollbackRequired: true,
      });
      expect(update.applied).toBe(true);
      expect(getTaskFlowById(flow.flowId)?.stateJson).toMatchObject({
        proposals: [
          {
            proposalId: "click-local-button",
            kind: "click",
          },
        ],
        outcomes: [
          {
            proposalId: "click-local-button",
            status: "denied",
            rollback: {
              feasible: false,
              requiredBeforeLiveExecution: true,
            },
          },
        ],
      });
    });
  });

  it("cancels evaluation runs through OpenClaw native flow cancellation", async () => {
    await withDesktopHarnessStateDir(async () => {
      const flow = createDesktopAutomationEvaluationRun({
        enabled: true,
        ownerKey: "agent:main:main",
        goal: "Evaluate cancellation behavior",
      });

      const cancelled = await cancelDesktopAutomationEvaluationRun({
        cfg: {} as never,
        flowId: flow.flowId,
      });

      expect(cancelled.found).toBe(true);
      expect(cancelled.cancelled).toBe(true);
      expect(getTaskFlowById(flow.flowId)?.status).toBe("cancelled");
    });
  });
});
