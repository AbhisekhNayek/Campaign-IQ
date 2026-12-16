import { describe, expect, it } from "vitest";
import { allocate, metrics, temporalReason } from "../lib/engine";
import { evaluate } from "../lib/evaluator";
import { demoEvidence, demoRequest } from "../lib/demo";
import type { Campaign, Evidence } from "../lib/model";
import { POST as run } from "../app/api/campaigns/run/route";
import { POST as verify } from "../app/api/evaluate/route";

const config: Campaign = {
  ...demoRequest,
  budget: 10,
  rules: [
    { channel: "Paid search", min: 0, max: null },
    { channel: "Paid social", min: 0, max: null },
  ],
};
const evidence: Evidence[] = [
  { ...demoEvidence[0], spend: 4, conversions: 8, revenue: 12 },
  { ...demoEvidence[3], spend: 6, conversions: 3, revenue: 30 },
];

describe("bounded optimization", () => {
  it("maximizes conversions and revenue using their own rates", () => {
    const rules = config.rules.map((rule) => ({ ...rule, max: 5 }));
    const request = { ...config, budget: 6, rules };
    expect(
      allocate(request, evidence).allocations.map((a) => [a.channel, a.amount]),
    ).toEqual([
      ["Paid search", 4],
      ["Paid social", 2],
    ]);
    expect(
      allocate({ ...request, objective: "Revenue" }, evidence).allocations.map(
        (a) => [a.channel, a.amount],
      ),
    ).toEqual([
      ["Paid social", 5],
      ["Paid search", 1],
    ]);
  });
  it("preserves unallocated minor units when observed spending caps bind", () => {
    const request = { ...config, budget: 12, allowUnallocated: true };
    const plan = allocate(request, evidence);
    expect(plan).toMatchObject({
      allocated: 10,
      unallocated: 2,
      budgetUtilization: 100 * (10 / 12),
      expected: 11,
    });
    expect(evaluate(request, evidence, plan).verified).toBe(true);
    expect(() =>
      allocate({ ...request, allowUnallocated: false }, evidence),
    ).toThrow(/caps/);
  });
  it("requires evidence even when extrapolation is justified and warns when used", () => {
    const request = {
      ...config,
      budget: 12,
      extrapolationReason:
        "Confirmed expanded inventory with comparable unit pricing.",
    };
    const plan = allocate(request, evidence);
    const audit = evaluate(request, evidence, plan);
    expect(audit.verified).toBe(true);
    expect(
      audit.checks.find((check) => check.name === "Extrapolation"),
    ).toMatchObject({
      status: "Warning",
      actual: "Paid search",
      detail: request.extrapolationReason,
    });
    expect(
      evaluate({ ...request, extrapolationReason: undefined }, evidence, plan)
        .verified,
    ).toBe(false);
    expect(() => allocate(request, [])).toThrow(/No eligible/);
  });
  it("allocates only mandatory spending to zero-rate channels in partial mode", () => {
    const rows = [evidence[0], { ...evidence[1], conversions: 0 }];
    const request = {
      ...config,
      allowUnallocated: true,
      rules: [config.rules[0], { ...config.rules[1], min: 2 }],
    };
    const plan = allocate(request, rows);
    expect(plan.unallocated).toBe(4);
    expect(
      plan.allocations.find((a) => a.channel === "Paid social")?.amount,
    ).toBe(2);
    expect(evaluate(request, rows, plan).verified).toBe(true);
  });
  it("reports a floor above observed spend as infeasible", () => {
    const request = {
      ...config,
      rules: [{ channel: "Paid search", min: 5, max: null } as const],
    };
    expect(() => allocate(request, evidence)).toThrow(
      /evidence-supported spend/,
    );
  });
  it("rounds up to the next minor unit at a fractional target crossing", () => {
    const request = {
      ...config,
      budget: 5,
      outcomeTarget: 1,
      rules: [config.rules[0]],
    };
    const rows = [{ ...evidence[0], spend: 5, conversions: 2 }];
    const plan = allocate(request, rows);
    expect(plan).toMatchObject({ allocated: 3, unallocated: 2, expected: 1.2 });
    expect(evaluate(request, rows, plan).verified).toBe(true);
  });
  it("checks exact equality across channels for a revenue target", () => {
    const request = {
      ...config,
      budget: 7,
      outcomeTarget: 2,
      objective: "Revenue" as const,
      rules: [
        { ...config.rules[0], min: 1, max: 1 },
        { ...config.rules[1], min: 2, max: null },
      ],
    };
    const rows = [
      { ...evidence[0], spend: 3, revenue: 2 },
      { ...evidence[1], spend: 3, revenue: 2 },
    ];
    const plan = allocate(request, rows);
    expect(plan).toMatchObject({ allocated: 3, unallocated: 4, expected: 2 });
    expect(evaluate(request, rows, plan).verified).toBe(true);
  });
  it("rejects an infeasible target and honors floors that already meet it", () => {
    expect(() => allocate({ ...config, outcomeTarget: 12 }, evidence)).toThrow(
      /infeasible/,
    );
    const request = {
      ...config,
      outcomeTarget: 1,
      rules: [
        { ...config.rules[0], min: 2 },
        { ...config.rules[1], min: 1 },
      ],
    };
    expect(allocate(request, evidence).allocated).toBe(3);
  });
  it("matches exhaustive integer enumeration across floors, caps, budgets and targets", () => {
    const rows = [
      { ...evidence[0], spend: 6, conversions: 5 },
      { ...evidence[1], spend: 6, conversions: 2 },
    ];
    for (const minimum of [0, 2]) {
      for (const maximum of [3, 5]) {
        for (const budget of [3, 5, 8]) {
          for (const outcomeTarget of [1, 2, 3, 4, 5]) {
            const request = {
              ...config,
              budget,
              outcomeTarget,
              rules: [
                { ...config.rules[0], min: minimum, max: maximum },
                config.rules[1],
              ],
            };
            const feasible = [];
            for (let first = minimum; first <= maximum; first++) {
              for (let second = 0; second <= 6; second++) {
                if (
                  first + second <= budget &&
                  first * 5 + second * 2 >= outcomeTarget * 6
                )
                  feasible.push(first + second);
              }
            }
            if (!feasible.length)
              expect(() => allocate(request, rows)).toThrow(/infeasible/);
            else {
              const plan = allocate(request, rows);
              expect(plan.allocated).toBe(Math.min(...feasible));
              expect(evaluate(request, rows, plan).verified).toBe(true);
            }
          }
        }
      }
    }
  });
});

describe("independent adversarial checks", () => {
  it.each([
    "unallocated",
    "utilization",
    "support",
    "objective",
    "model",
  ] as const)("detects tampered %s", (field) => {
    const request = { ...config, outcomeTarget: 3 };
    const plan = allocate(request, evidence);
    if (field === "unallocated") plan.unallocated = 0;
    if (field === "utilization") plan.budgetUtilization = 90;
    if (field === "support") plan.allocations[0].evidenceSpend = 10;
    if (field === "objective") plan.expected = 999;
    if (field === "model") plan.model = "bounded-linear-v1";
    expect(evaluate(request, evidence, plan).verified).toBe(false);
  });
  it("rejects a feasible but needlessly expensive plan even with internally consistent amounts and projections", () => {
    const request = { ...config, outcomeTarget: 3 };
    const optimal = allocate(request, evidence);
    const expensive = allocate({ ...request, outcomeTarget: 5 }, evidence);
    expect(optimal.allocated).toBe(2);
    expect(expensive.allocated).toBe(3);
    const evaluation = evaluate(request, evidence, expensive);
    expect(evaluation.verified).toBe(false);
    expect(
      evaluation.checks.find((check) => check.name === "Minimum cost")?.status,
    ).toBe("Failed");
  });
  it("rejects altered evidence lineage, currency, calendar and invalid amounts", () => {
    const plan = allocate(config, evidence);
    for (const change of [
      { provenance: "" },
      { currency: "EUR" as const },
      { reportDate: "2026-02-30" },
      { conversions: -1 },
      { availableAt: "2026-07-01T00:00:00Z" },
    ]) {
      expect(
        evaluate(config, [{ ...evidence[0], ...change }, evidence[1]], plan)
          .verified,
      ).toBe(false);
    }
    expect(
      temporalReason({ ...evidence[0], reportDate: "2026-02-30" }, config.asOf),
    ).toMatch(/invalid/i);
  });
});

describe("historical metrics and the route boundary", () => {
  it("uses contribution margin for break-even and handles zero margin", () => {
    expect(metrics(evidence, "Revenue", 2500)).toMatchObject({
      breakEvenROAS: 4,
      breakEvenCPA: (42 / 11) * 0.25,
    });
    expect(metrics(evidence, "Revenue", 0)).toMatchObject({
      breakEvenROAS: null,
      breakEvenCPA: 0,
    });
    expect(
      metrics([{ ...evidence[0], clicks: -1, revenue: null }], "Revenue"),
    ).toMatchObject({
      clicks: null,
      ctr: null,
      cpc: null,
      roas: null,
      costPerOutcome: null,
    });
  });
  it("runs minimum cost and independently verifies the returned plan over structured JSON", async () => {
    const request = { ...config, outcomeTarget: 3 };
    const post = (body: unknown) =>
      new Request("http://localhost/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    const result = await run(post({ request, evidence }));
    expect(result.status).toBe(200);
    const { plan, alternative, evaluation } = await result.json();
    expect(plan).toMatchObject({ allocated: 2, unallocated: 8, expected: 4 });
    expect(alternative).toBeNull();
    expect(evaluation.verified).toBe(true);
    const checked = await verify(post({ request, evidence, plan }));
    expect((await checked.json()).verified).toBe(true);
    expect(
      (
        await run(
          post({ request: { ...request, outcomeTarget: 12 }, evidence }),
        )
      ).status,
    ).toBe(422);
  });
});
