import { thresholdFraction } from "./decimal";
import { atOrBefore } from "./instant";
import {
  Campaign,
  Check,
  Evaluation,
  Evidence,
  Plan,
  channels,
  requestSchema,
  datasetSchema,
  planSchema,
} from "./model";
import { addFraction, compareFraction, Fraction } from "./optimization";

const same = (a: number | null, b: number | null) =>
  a === null || b === null
    ? a === b
    : Math.abs(a - b) <= Number.EPSILON * 8 * Math.max(1, Math.abs(b));
export function evaluate(
  r: Campaign,
  data: Evidence[],
  plan: Plan,
): Evaluation {
  const checks: Check[] = [];
  function check(
    name: string,
    expected: unknown,
    actual: unknown,
    pass: boolean,
    detail: string,
  ) {
    checks.push({
      name,
      expected: String(expected),
      actual: String(actual),
      status: pass ? "Passed" : "Failed",
      detail,
    });
  }
  const inputs = requestSchema.safeParse(r);
  const evidence = datasetSchema.safeParse(data);
  const submitted = planSchema.safeParse(plan);
  if (!inputs.success || !evidence.success || !submitted.success) {
    check(
      "Input integrity",
      "Valid request, evidence and plan",
      "Invalid input",
      false,
      "Malformed records, duplicate IDs, and invalid numeric fields cannot be verified.",
    );
    return { verified: false, checks };
  }
  r = inputs.data;
  data = evidence.data;
  plan = submitted.data;
  const modern = plan.model === "bounded-linear-v2";
  check(
    "Decision model",
    "bounded-linear-v2",
    plan.model,
    modern,
    "Historical plans can be reopened. Run the campaign again to apply current evidence and budget policies.",
  );
  const partial = r.outcomeTarget !== undefined || r.allowUnallocated === true;
  const ids = new Map(data.map((e) => [e.id, e]));
  check(
    "Evidence integrity",
    data.length,
    ids.size,
    ids.size === data.length,
    "Source identifiers must be unique.",
  );
  const total = plan.allocations.reduce((s, a) => s + a.amount, 0);
  check(
    "Budget conservation",
    r.budget,
    total,
    total === plan.allocated &&
      total <= r.budget &&
      (partial || total === r.budget),
    "Allocated spend must match the channel total and fit the budget. Full-funding requests must spend the entire budget.",
  );
  check(
    "Unallocated budget",
    r.budget - total,
    plan.unallocated,
    plan.unallocated === r.budget - total,
    "Unallocated budget equals budget less channel spending.",
  );
  const utilization = 100 * (total / r.budget);
  check(
    "Budget utilization",
    utilization,
    plan.budgetUtilization,
    plan.budgetUtilization !== undefined &&
      same(plan.budgetUtilization, utilization),
    "Budget utilization is the percentage of requested minor units assigned.",
  );
  check(
    "Objective",
    r.objective,
    plan.objective,
    r.objective === plan.objective,
    "All estimates use the requested outcome.",
  );
  const allocated = new Map(plan.allocations.map((a) => [a.channel, a]));
  check(
    "Channel eligibility",
    "Unique selected channels",
    allocated.size,
    allocated.size === plan.allocations.length &&
      plan.allocations.every((a) =>
        r.rules.some((s) => s.channel === a.channel),
      ),
    "Only channels in the decision request may receive spend.",
  );
  let expectedTotal: Fraction = { numerator: 0n, denominator: 1n };
  const margin = r.contributionMarginBps ?? 10000;
  const extrapolated: string[] = [];
  const objectiveKey =
    r.objective === "Revenue"
      ? "revenue"
      : r.objective === "Clicks"
        ? "clicks"
        : "conversions";
  const target = r.minROAS === null ? null : thresholdFraction(r.minROAS);
  const decision = Date.parse(r.asOf);
  const timely = (e: Evidence) =>
    e.availableAt !== null &&
    atOrBefore(e.availableAt, r.asOf) &&
    (e.context?.type !== "Delivery" ||
      (e.context.periodStart <= e.context.periodEnd &&
        e.context.periodEnd <= e.reportDate)) &&
    e.reportDate <= new Date(decision).toISOString().slice(0, 10) &&
    e.reportDate <= new Date(e.availableAt).toISOString().slice(0, 10);
  const rates: {
    outcomes: bigint;
    spend: bigint;
    order: number;
    amount: number;
    min: number;
    max: number;
  }[] = [];
  for (const rule of r.rules) {
    const a = allocated.get(rule.channel),
      amount = a?.amount ?? 0,
      cap = rule.max ?? r.budget;
    check(
      rule.channel + " bounds",
      rule.min + "–" + cap,
      amount,
      Number.isSafeInteger(amount) && amount >= rule.min && amount <= cap,
      "Channel bounds in minor units.",
    );
    const eligible = data.filter(
      (e) =>
        e.channel === rule.channel &&
        timely(e) &&
        e.currency === r.currency &&
        (!r.audience ||
          r.audience.toLowerCase() === e.audience.toLowerCase()) &&
        ["Campaign report", "Channel performance", "Delivery"].includes(
          e.kind,
        ) &&
        (e.spend ?? 0) > 0 &&
        e[objectiveKey] !== null,
    );
    function totalOf(
      field: "spend" | "impressions" | "clicks" | "conversions" | "revenue",
    ) {
      return eligible.length && eligible.every((e) => e[field] !== null)
        ? eligible.reduce((s, e) => s + e[field]!, 0)
        : null;
    }
    const div = (x: number | null, y: number | null, k = 1) =>
      x === null || y === null || y <= 0 ? null : (x / y) * k;
    const spend = totalOf("spend"),
      clicks = totalOf("clicks"),
      impressions = totalOf("impressions"),
      conversions = totalOf("conversions"),
      rev = totalOf("revenue"),
      out = totalOf(objectiveKey);
    const m = {
      impressions,
      clicks,
      conversions,
      ctr: div(clicks, impressions, 100),
      cpc: div(spend, clicks),
      cpm: div(spend, impressions, 1000),
      cpa: div(spend, conversions),
      roas: div(rev, spend),
      conversionRate: div(conversions, clicks, 100),
      costPerOutcome: div(spend, out),
      breakEvenROAS: spend && margin > 0 ? 10000 / margin : null,
      breakEvenCPA: div(rev, conversions, margin / 10000),
    };
    const meets =
      (r.maxCPA === null ||
        (spend !== null &&
          !!conversions &&
          BigInt(spend) <= BigInt(conversions) * BigInt(r.maxCPA))) &&
      (target === null ||
        (rev !== null &&
          spend !== null &&
          spend > 0 &&
          BigInt(spend) * target.numerator <=
            BigInt(rev) * target.denominator));
    const supportedCap = Math.min(
      cap,
      r.budget,
      r.extrapolationReason ? r.budget : (spend ?? 0),
    );
    if (spend && out !== null && meets)
      rates.push({
        outcomes: BigInt(out),
        spend: BigInt(spend),
        order: channels.indexOf(rule.channel),
        amount,
        min: rule.min,
        max: supportedCap,
      });
    if (!a) continue;
    check(
      rule.channel + " evidence spend",
      spend,
      a.evidenceSpend,
      spend !== null && spend === a.evidenceSpend,
      "Recomputed the pooled spend backing the channel estimate.",
    );
    check(
      rule.channel + " forecast limits",
      supportedCap,
      amount,
      amount <= supportedCap,
      "Spend is limited to observed spend unless the request explicitly justifies extrapolation.",
    );
    if (spend !== null && amount > spend) extrapolated.push(rule.channel);
    const cited = a.refs.map((id) => ids.get(id));
    const references = eligible.map((e) => e.id).sort();
    check(
      rule.channel + " evidence",
      references.join(", "),
      [...a.refs].sort().join(", "),
      references.length > 0 &&
        JSON.stringify([...a.refs].sort()) === JSON.stringify(references),
      "Rebuilt the complete eligible source set.",
    );
    check(
      rule.channel + " temporal cutoff",
      r.asOf,
      cited.length + " references",
      cited.every((e) => !!e && timely(e)),
      "Checked reporting period and availability against decision time.",
    );
    check(
      rule.channel + " provenance",
      "Documented sources",
      cited.filter((e) => e?.provenance.trim() && e.source.trim()).length,
      cited.length > 0 &&
        cited.every((e) => !!e?.source.trim() && !!e.provenance.trim()),
      "Every cited record needs source lineage.",
    );
    check(
      rule.channel + " requirements",
      "All active thresholds",
      "CPA " + (m.cpa ?? "unknown") + " / ROAS " + (m.roas ?? "unknown"),
      meets,
      "Checked pooled CPA and ROAS independently.",
    );
    const bad = (Object.keys(m) as (keyof typeof m)[]).filter(
      (key) => !same(m[key], a.metrics[key]),
    );
    check(
      rule.channel + " metrics",
      "Recomputed pooled metrics",
      bad.length ? bad.join(", ") + " mismatch" : "Match",
      !bad.length,
      "Counts and weighted rates are recomputed from the full eligible dataset.",
    );
    const estimate = spend && out !== null ? (amount * out) / spend : null;
    check(
      rule.channel + " outcome",
      estimate,
      a.expected,
      estimate !== null && same(estimate, a.expected),
      "Derived from spend times the observed outcome rate.",
    );
    const observations = eligible.map(
      (e) => (amount * e[objectiveKey]!) / e.spend!,
    );
    const bounds =
      observations.length >= 2
        ? [Math.min(...observations), Math.max(...observations)]
        : null;
    check(
      rule.channel + " observed range",
      bounds?.join(" – ") ?? "Insufficient observations",
      a.observedRange?.join(" – ") ?? "Insufficient observations",
      bounds && a.observedRange
        ? same(bounds[0], a.observedRange[0]) &&
            same(bounds[1], a.observedRange[1])
        : a.observedRange === null && bounds === null,
      "Range obtained by applying each historical rate to planned spend.",
    );
    if (spend && out !== null)
      expectedTotal = addFraction(expectedTotal, {
        numerator: BigInt(amount) * BigInt(out),
        denominator: BigInt(spend),
      });
  }
  const estimate =
    Number(expectedTotal.numerator) / Number(expectedTotal.denominator);
  check(
    "Recommendation consistency",
    estimate,
    plan.expected,
    same(estimate, plan.expected),
    "Sum of independently derived outcomes.",
  );
  const gain = rates.some(
    (a) =>
      a.amount > a.min &&
      rates.some(
        (b) => b.amount < b.max && b.outcomes * a.spend > a.outcomes * b.spend,
      ),
  );
  check(
    "Allocation efficiency",
    "No beneficial feasible transfer",
    gain ? "Transfer available" : "Satisfied",
    !gain,
    "Checks whether shifting spend between eligible channels could increase the objective.",
  );
  const wrongTie = rates.some(
    (a) =>
      a.amount > a.min &&
      rates.some(
        (b) =>
          b.order < a.order &&
          b.amount < b.max &&
          b.outcomes * a.spend === a.outcomes * b.spend,
      ),
  );
  check(
    "Deterministic tie break",
    "Earlier equal-rate channels filled first",
    wrongTie ? "Priority mismatch" : "Satisfied",
    !wrongTie,
    "Checks the declared channel priority within exact rate ties.",
  );
  if (r.outcomeTarget !== undefined) {
    const required = { numerator: BigInt(r.outcomeTarget), denominator: 1n };
    const reached = compareFraction(expectedTotal, required) >= 0n;
    check(
      "Minimum outcome target",
      r.outcomeTarget,
      estimate,
      reached,
      "Exact rational outcome must reach the requested target.",
    );
    // At an efficient fixed-budget allocation, dropping the cheapest outcome loss
    // yields the best projected outcome available at one unit less.
    const canRemove = rates.some(
      (rate) =>
        rate.amount > rate.min &&
        compareFraction(
          addFraction(expectedTotal, {
            numerator: -rate.outcomes,
            denominator: rate.spend,
          }),
          required,
        ) >= 0n,
    );
    check(
      "Minimum cost",
      "No cheaper feasible allocation",
      canRemove ? "A minor unit can be removed" : "Satisfied",
      !gain && !canRemove,
      "Checks fixed-spend efficiency and tests whether one less minor unit can still meet the exact target.",
    );
  } else if (partial) {
    const underfunded =
      total < r.budget &&
      rates.some((rate) => rate.outcomes > 0n && rate.amount < rate.max);
    const wasted = rates.some(
      (rate) => rate.outcomes === 0n && rate.amount > rate.min,
    );
    check(
      "Optional spend",
      "Fund all productive capacity within the budget",
      "Discretionary spend " +
        (underfunded || wasted ? "is inconsistent" : "is supported"),
      !underfunded && !wasted,
      "Unallocated budget is permitted after positive-rate capacity is exhausted.",
    );
  }
  if (extrapolated.length && r.extrapolationReason) {
    checks.push({
      name: "Extrapolation",
      status: "Warning",
      expected: "User-supplied justification",
      actual: extrapolated.join(", "),
      detail: r.extrapolationReason,
    });
  }
  if (!r.maxCPA && r.minROAS === null)
    checks.push({
      name: "Optional performance thresholds",
      status: "Skipped",
      expected: "Optional",
      actual: "Unset",
      detail: "No CPA or ROAS threshold was requested.",
    });
  if (!plan.allocations.some((a) => a.refs.length))
    checks.push({
      name: "Outcome support",
      status: "Insufficient evidence",
      expected: "Cited performance evidence",
      actual: "No sources",
      detail: "Outcome estimates require eligible evidence.",
    });
  if (
    data.some(
      (e) => e.synthetic && plan.allocations.some((a) => a.refs.includes(e.id)),
    )
  )
    checks.push({
      name: "Synthetic sources",
      status: "Warning",
      expected: "Review dataset origin",
      actual: "Synthetic evidence used",
      detail:
        "These estimates demonstrate the model using synthetic observations.",
    });
  return {
    verified: !checks.some(
      (c) => c.status === "Failed" || c.status === "Insufficient evidence",
    ),
    checks,
  };
}
