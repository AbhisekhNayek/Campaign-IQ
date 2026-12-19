import { describe, it, expect } from "vitest";
import { demoRequest, demoEvidence } from "../lib/demo";
import { runCampaign } from "../lib/pipeline";
import { evaluate } from "../lib/evaluator";
import { makeTrial, labCases } from "../lib/integrity-lab";
import { comparePlans } from "../lib/plan-comparison";
import { POST as timeline } from "../app/api/campaigns/timeline/route";
import { POST as replay } from "../app/api/campaigns/replay/route";
import { POST as simulate } from "../app/api/campaigns/simulate/route";
import type { TemporalComparison } from "../lib/scenarios";
const input = { request: demoRequest, evidence: demoEvidence };
function request(data: unknown) {
  return new Request("http://localhost/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}
const baselinePromise = () => runCampaign(input);

describe("what-if and time machine", () => {
  it("compares verified scenarios against shared evidence and reports comparable cost and outcome changes", async () => {
    const response = await simulate(
      request({
        evidence: demoEvidence,
        scenarios: [
          demoRequest,
          { ...demoRequest, budget: 9_000_000 },
          { ...demoRequest, budget: -1 },
        ],
      }),
    );
    const { scenarios } = await response.json();
    expect(scenarios[2].error.status).toBe(400);
    const [a, b] = scenarios.map(
      (row: { result: Awaited<ReturnType<typeof runCampaign>> }) => row.result,
    );
    const changes = comparePlans(a, b);
    expect(changes.allocated).toBe("−$30,000.00");
    expect(changes.projected).toMatch(/^−/);
    expect(changes.cost).not.toBeNull();
    expect(
      changes.channels.some((channel) => channel.change?.startsWith("−$")),
    ).toBe(true);
    expect(a.fingerprint).toBe(b.fingerprint);
    expect(
      comparePlans(a, { ...b, request: { ...b.request, objective: "Revenue" } })
        .projected,
    ).toBeNull();
  });
  it("tracks the late fixture and derives two verified decisions independently", async () => {
    const response = await timeline(
      request({
        ...input,
        cutoffs: [demoRequest.asOf, "2026-07-04T00:00:00Z"],
      }),
    );
    expect(response.ok).toBe(true);
    const comparison: TemporalComparison = await response.json();
    const [before, after] = comparison.snapshots;
    expect(comparison.newlyAvailable).toContain("SYN-LATE");
    expect(
      before.evidence.find((row) => row.id === "SYN-LATE")?.reason,
    ).toMatch(/unavailable/i);
    expect(
      after.evidence.find((row) => row.id === "SYN-LATE")?.reason,
    ).toBeNull();
    expect(
      before.result?.plan.allocations.flatMap((row) => row.refs),
    ).not.toContain("SYN-LATE");
    expect(after.result?.plan.allocations.flatMap((row) => row.refs)).toContain(
      "SYN-LATE",
    );
    expect(before.result?.evaluation.verified).toBe(true);
    expect(after.result?.evaluation.verified).toBe(true);
    expect(
      comparePlans(before.result!, after.result!).checks.some((check) =>
        check.name.includes("evidence"),
      ),
    ).toBe(true);
  });
  it("reports evidence even when one cutoff cannot produce a plan and rejects reversed dates", async () => {
    const earlier = "2026-01-01T00:00:00Z";
    const comparison: TemporalComparison = await (
      await timeline(
        request({ ...input, cutoffs: [earlier, demoRequest.asOf] }),
      )
    ).json();
    expect(comparison.snapshots[0].error?.status).toBe(422);
    expect(
      comparison.snapshots[0].evidence.filter((row) => row.reason === null),
    ).toHaveLength(0);
    expect(comparison.snapshots[1].result?.evaluation.verified).toBe(true);
    expect(
      (
        await timeline(
          request({ ...input, cutoffs: [demoRequest.asOf, earlier] }),
        )
      ).status,
    ).toBe(400);
  });
});
describe("decision integrity lab", () => {
  it.each(
    labCases.map(
      (option, index) =>
        [
          option.id,
          [
            "Budget conservation",
            "metrics",
            "temporal cutoff",
            "Channel eligibility",
            "evidence",
          ][index],
        ] as const,
    ),
  )("detects %s without changing the original", async (kind, checkName) => {
    const baseline = await baselinePromise();
    const untouched = structuredClone(baseline);
    const { input } = makeTrial(baseline, kind);
    const report = evaluate(input.request, input.evidence, input.plan);
    expect(report.verified).toBe(false);
    expect(
      report.checks.some(
        (check) => check.status === "Failed" && check.name.includes(checkName),
      ),
    ).toBe(true);
    expect(baseline).toEqual(untouched);
  });
});
describe("decision fingerprints and replay", () => {
  it("canonicalizes request defaults, rule order, evidence order and equivalent zoned timestamps", async () => {
    const original = await baselinePromise();
    const current = await runCampaign({
      request: {
        ...demoRequest,
        name: " " + demoRequest.name + " ",
        audience: demoRequest.audience.toUpperCase(),
        asOf: "2026-07-01T05:29:59.00000+05:30",
        rules: [...demoRequest.rules].reverse(),
        allowUnallocated: false,
        contributionMarginBps: 10000,
      },
      evidence: [...demoEvidence].reverse(),
    });
    expect(current.id).not.toBe(original.id);
    expect(current.reproducibility).toEqual(original.reproducibility);
  });
  it("checks the original output as well as the newly derived result", async () => {
    const original = await baselinePromise();
    const originalOutput = {
      plan: original.plan,
      alternative: original.alternative,
    };
    const body = {
      ...input,
      baseline: original.reproducibility,
      originalOutput,
    };
    const success = await replay(request(body));
    expect((await success.json()).matched).toBe(true);
    const corrupted = structuredClone(body);
    corrupted.originalOutput.plan.expected += 1;
    const changed = await (await replay(request(corrupted))).json();
    expect(changed.matched).toBe(false);
    expect(changed.checks.originalOutput).toBe(false);
    expect(changed.checks.output).toBe(true);
    const editedInput = {
      ...body,
      request: { ...demoRequest, name: "Renamed campaign" },
      evidence: demoEvidence.map((row, index) =>
        index ? row : { ...row, provenance: "Updated source label" },
      ),
    };
    const edited = await (await replay(request(editedInput))).json();
    expect(edited.checks).toMatchObject({
      inputs: false,
      evidence: false,
      output: true,
    });
  });
});
