import { describe, it, expect } from "vitest";
import { runCampaign } from "../lib/pipeline";
import { demoEvidence, demoRequest } from "../lib/demo";
import { restoreHistory, storedCampaign } from "../lib/history";
describe("snapshot-bound history", () => {
  it("retains compatible legacy decisions and skips damaged or unrelated entries individually", async () => {
    const current = storedCampaign.parse(
      await runCampaign({ request: demoRequest, evidence: demoEvidence }),
    );
    const legacy = {
      ...current,
      id: "legacy",
      engineVersion: "1.0.0",
      trace: current.trace.map((t) => ({
        ...t,
        executionId: "legacy",
        engineVersion: "1.0.0",
      })),
    };
    const mismatched = { ...current, fingerprint: "a".repeat(64) };
    const wrongTrace = { ...current, trace: legacy.trace };
    const loaded = await restoreHistory(
      JSON.stringify([null, mismatched, legacy, wrongTrace, current]),
    );
    expect(loaded.skipped).toBe(3);
    expect(loaded.records.map((r) => r.id)).toEqual(["legacy", current.id]);
    expect(loaded.records.every((r) => r.evaluation.verified)).toBe(true);
  });
  it("reopens a previous-model decision and asks for a fresh verification", async () => {
    const old = storedCampaign.parse(
      await runCampaign({ request: demoRequest, evidence: demoEvidence }),
    );
    old.engineVersion = "1.1.0";
    old.plan.model = "bounded-linear-v1";
    old.trace = old.trace.map((stage) => ({
      ...stage,
      engineVersion: old.engineVersion,
    }));
    delete old.plan.unallocated;
    delete old.plan.budgetUtilization;
    const history = await restoreHistory(JSON.stringify([old]));
    expect(history.skipped).toBe(0);
    expect(history.records[0].evaluation.verified).toBe(false);
    expect(
      history.records[0].evaluation.checks.find(
        (check) => check.name === "Decision model",
      )?.detail,
    ).toMatch(/Run the campaign again/);
  });
  it("rechecks saved amounts before displaying the verified label", async () => {
    const current = storedCampaign.parse(
      await runCampaign({ request: demoRequest, evidence: demoEvidence }),
    );
    current.plan.allocated -= 1;
    const { records } = await restoreHistory(JSON.stringify([current]));
    expect(records[0].evaluation.verified).toBe(false);
  });
});
