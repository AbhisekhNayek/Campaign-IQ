import { Campaign, Check, Evaluation, Evidence, Plan } from "./model";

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
    total === r.budget && total === plan.allocated,
    "Sum of channel minor units must equal the requested and reported totals.",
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
  let expectedTotal = 0;
  const objectiveKey =
    r.objective === "Revenue"
      ? "revenue"
      : r.objective === "Clicks"
        ? "clicks"
        : "conversions";
  const decision = Date.parse(r.asOf);
  const timely = (e: Evidence) =>
    e.availableAt !== null &&
    Date.parse(e.availableAt) <= decision &&
    e.reportDate <= new Date(decision).toISOString().slice(0, 10) &&
    e.reportDate <= new Date(e.availableAt).toISOString().slice(0, 10);
  const rates: { rate: number; amount: number; min: number; max: number }[] =
    [];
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
      x === null || y === null || y === 0 ? null : (x * k) / y;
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
      breakEvenROAS: spend ? 1 : null,
      breakEvenCPA: div(rev, conversions),
    };
    const meets =
      (r.maxCPA === null || (m.cpa !== null && m.cpa <= r.maxCPA)) &&
      (r.minROAS === null || (m.roas !== null && m.roas >= r.minROAS));
    if (spend && out !== null && meets)
      rates.push({ rate: out / spend, amount, min: rule.min, max: cap });
    if (!a) continue;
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
    expectedTotal += estimate ?? 0;
  }
  check(
    "Recommendation consistency",
    expectedTotal,
    plan.expected,
    same(expectedTotal, plan.expected),
    "Sum of independently derived outcomes.",
  );
  const gain = rates.some(
    (a) =>
      a.amount > a.min &&
      rates.some((b) => b.amount < b.max && b.rate > a.rate),
  );
  check(
    "Allocation efficiency",
    "No beneficial feasible transfer",
    gain ? "Transfer available" : "Satisfied",
    !gain,
    "Checks whether shifting spend between eligible channels could increase the objective.",
  );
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
