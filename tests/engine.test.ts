import { describe, it, expect } from "vitest";
import { allocate, metrics, temporalReason, exclusion } from "../lib/engine";
import { evaluate } from "../lib/evaluator";
import { demoRequest as r, demoEvidence as data } from "../lib/demo";
import { datasetSchema, requestSchema, Plan, Evidence } from "../lib/model";
import { fingerprint, runCampaign } from "../lib/pipeline";
const source: Evidence = {
  ...data[0],
  spend: 10000,
  impressions: 2000,
  clicks: 100,
  conversions: 5,
  revenue: 20000,
};
describe("pooled historical metrics", () => {
  it("defines every rate and unit", () =>
    expect(metrics([source], "Conversions")).toEqual({
      impressions: 2000,
      clicks: 100,
      conversions: 5,
      ctr: 5,
      cpc: 100,
      cpm: 5000,
      cpa: 2000,
      roas: 2,
      conversionRate: 5,
      costPerOutcome: 2000,
      breakEvenROAS: 1,
      breakEvenCPA: 4000,
    }));
  it("weights by the appropriate pooled denominator", () =>
    expect(
      metrics([source, { ...source, spend: 30000, clicks: 50 }], "Clicks").cpc,
    ).toBeCloseTo(40000 / 150));
  it("preserves missing and zero denominators", () => {
    const x = metrics(
      [{ ...source, impressions: 0, conversions: 0, clicks: null }],
      "Conversions",
    );
    expect(x.ctr).toBeNull();
    expect(x.cpa).toBeNull();
    expect(x.clicks).toBeNull();
  });
  it("uses revenue minor units for revenue objectives", () =>
    expect(metrics([source], "Revenue").costPerOutcome).toBe(0.5));
});
describe("as-of validation", () => {
  it("rejects an impossible timezone offset", () =>
    expect(
      requestSchema.safeParse({ ...r, asOf: "2026-06-30T12:00:00+99:99" })
        .success,
    ).toBe(false));
  it.each([
    [{ availableAt: null }, "Missing"],
    [{ availableAt: "2026-07-01T00:00:00Z" }, "unavailable"],
    [{ reportDate: "2026-07-01" }, "future"],
    [{ availableAt: "2024-01-01T00:00:00Z" }, "precedes"],
  ] as const)("rejects %j", (change, reason) =>
    expect(temporalReason({ ...source, ...change }, r.asOf)).toContain(reason),
  );
  it("includes an observation available exactly at cutoff", () =>
    expect(
      temporalReason({ ...source, availableAt: r.asOf }, r.asOf),
    ).toBeNull());
  it.each([
    [{ currency: "GBP" }, "Currency"],
    [{ audience: "another" }, "Audience"],
    [{ kind: "Creative" }, "Contextual"],
    [{ channel: "Video" }, "Channel"],
    [{ spend: 0 }, "spend"],
    [{ conversions: null }, "objective"],
  ] as const)("filters %j", (change, s) =>
    expect(exclusion({ ...source, ...change }, r)).toContain(s),
  );
});
describe("integer bounded allocation", () => {
  it("matches brute force for a small integer budget", () => {
    const config = {
      ...r,
      budget: 31,
      rules: [
        { channel: "Paid search" as const, min: 2, max: 19 },
        { channel: "Paid social" as const, min: 5, max: 30 },
      ],
    };
    const evidence = [
      source,
      {
        ...source,
        id: "social",
        channel: "Paid social" as const,
        conversions: 15,
      },
    ];
    const plan = allocate(config, evidence);
    const possible = Array.from({ length: 18 }, (_, i) => i + 2).map(
      (s) => (s * 5 + (31 - s) * 15) / 10000,
    );
    expect(plan.expected).toBeCloseTo(Math.max(...possible));
    expect(plan.allocated).toBe(31);
  });
  it.each(["Clicks", "Revenue", "Conversions"] as const)(
    "fully funds %s and passes independent verification",
    (objective) => {
      const req = { ...r, objective };
      const plan = allocate(req, data);
      expect(plan.allocations.reduce((s, a) => s + a.amount, 0)).toBe(r.budget);
      expect(evaluate(req, data, plan).verified).toBe(true);
    },
  );
  it("excludes a channel below the performance threshold", () => {
    const req = {
      ...r,
      budget: 1000,
      minROAS: 5,
      rules: r.rules.map((s) => ({ ...s, min: 0 })),
    };
    const plan = allocate(req, data);
    expect(plan.allocations.every((a) => a.channel === "Email")).toBe(true);
  });
  it("rejects incompatible floors, caps and eligibility", () => {
    expect(() => allocate({ ...r, budget: 1 }, data)).toThrow(/minimum/);
    expect(() => allocate({ ...r, budget: 99999999 }, data)).toThrow(/caps/);
    expect(() => allocate({ ...r, audience: "Unknown" }, data)).toThrow(
      /eligible/,
    );
  });
  it("does not fabricate a plan with missing evidence", () =>
    expect(() =>
      allocate(
        { ...r, rules: [{ channel: "Paid search", min: 0, max: null }] },
        [],
      ),
    ).toThrow(/No eligible/));
  it("normalizes ordering in hashes and plans", () => {
    expect(fingerprint(data)).toBe(fingerprint([...data].reverse()));
    expect(allocate(r, data)).toEqual(
      allocate({ ...r, rules: [...r.rules].reverse() }, [...data].reverse()),
    );
  });
  it("rejects bad dates, negative values and duplicate IDs", () => {
    expect(requestSchema.safeParse({ ...r, start: "2026-02-30" }).success).toBe(
      false,
    );
    expect(requestSchema.safeParse({ ...r, budget: -1 }).success).toBe(false);
    expect(datasetSchema.safeParse([source, source]).success).toBe(false);
  });
});
describe("descriptive uncertainty", () => {
  it("bounds a pooled projection by the lowest and highest observed rates", () => {
    const plan = allocate(r, data);
    for (const line of plan.allocations) {
      expect(line.observedRange).not.toBeNull();
      expect(line.expected).toBeGreaterThanOrEqual(line.observedRange![0]);
      expect(line.expected).toBeLessThanOrEqual(line.observedRange![1]);
    }
  });
  it("withholds the range with a single observation", () => {
    const cfg = {
      ...r,
      budget: source.spend!,
      rules: [{ channel: "Paid search" as const, min: 0, max: null }],
    };
    expect(allocate(cfg, [source]).allocations[0].observedRange).toBeNull();
  });
  it("detects altered range endpoints", () => {
    const plan = allocate(r, data);
    plan.allocations[0].observedRange = [0, 0];
    expect(evaluate(r, data, plan).verified).toBe(false);
  });
});
describe("independent verification", () => {
  const corruptions: [string, (p: Plan) => void][] = [
    ["budget", (p) => p.allocated++],
    ["expected total", (p) => p.expected++],
    ["metric", (p) => (p.allocations[0].metrics.cpm = 0)],
    ["duplicate channel", (p) => p.allocations.push(p.allocations[0])],
    ["fabricated reference", (p) => p.allocations[0].refs.push("unknown")],
    ["late evidence", (p) => p.allocations[0].refs.push("SYN-LATE")],
    [
      "required channel",
      (p) => {
        p.allocations = p.allocations.filter((a) => a.channel !== "Email");
      },
    ],
    ["wrong objective", (p) => (p.objective = "Revenue")],
    [
      "swapped evidence",
      (p) => (p.allocations[0].refs = p.allocations[1].refs),
    ],
  ];
  it.each(corruptions)("detects %s", (_, change) => {
    const plan = allocate(r, data);
    change(plan);
    expect(evaluate(r, data, plan).verified).toBe(false);
  });
  it("detects a feasible but inferior decision", () => {
    const baseline = allocate(r, data, true);
    expect(
      evaluate(r, data, baseline).checks.find(
        (x) => x.name === "Allocation efficiency",
      )?.status,
    ).toBe("Failed");
  });
  it("traces real stage transitions and failed runs", async () => {
    const statuses: string[] = [];
    const res = await runCampaign({ request: r, evidence: data }, (t) =>
      statuses.push(t.status),
    );
    expect(res.trace).toHaveLength(8);
    expect(statuses).toHaveLength(16);
    expect(res.trace.every((t) => t.duration !== null && !!t.finished)).toBe(
      true,
    );
    await expect(
      runCampaign({ request: { ...r, budget: 1 }, evidence: data }, (e) =>
        statuses.push(e.status),
      ),
    ).rejects.toThrow();
    expect(statuses).toContain("Failed");
    expect(statuses.at(-1)).toBe("Skipped");
  });
});
