import {
  Campaign,
  Evidence,
  Plan,
  channels,
  day,
  requestSchema,
  recordSchema,
  timestamp,
  maxEvidenceRows,
} from "./model";
import { thresholdFraction } from "./decimal";
import { atOrBefore } from "./instant";
import { addFraction, compareFraction, outcomeFor } from "./optimization";

export const engineVersion = "2.0.0";
export class DomainError extends Error {}

export function temporalReason(e: Evidence, asOf: string) {
  if (!timestamp.safeParse(asOf).success) return "Set a valid decision cutoff";
  if (!day.safeParse(e.reportDate).success) return "Invalid reporting date";
  if (!e.availableAt) return "Missing availability timestamp";
  if (!timestamp.safeParse(e.availableAt).success)
    return "Invalid availability timestamp";
  if (e.reportDate > new Date(asOf).toISOString().slice(0, 10))
    return "Reporting period is in the future";
  if (e.context?.type === "Delivery") {
    if (e.context.periodStart > e.context.periodEnd)
      return "Delivery period ends before it starts";
    if (e.context.periodEnd > e.reportDate)
      return "Delivery period extends beyond the reporting date";
  }
  if (!atOrBefore(e.availableAt, asOf))
    return "Source was unavailable at decision time";
  if (e.reportDate > new Date(e.availableAt).toISOString().slice(0, 10))
    return "Availability precedes reporting date";
  return null;
}

export const outcomeKey = (objective: Campaign["objective"]) =>
  objective === "Conversions"
    ? "conversions"
    : objective === "Clicks"
      ? "clicks"
      : "revenue";

export function exclusion(e: Evidence, r: Campaign) {
  const timing = temporalReason(e, r.asOf);
  if (timing) return timing;
  if (!recordSchema.safeParse(e).success) return "Invalid evidence record";
  if (!r.rules.some((rule) => rule.channel === e.channel))
    return "Channel is excluded";
  if (e.currency !== r.currency) return "Currency mismatch";
  if (
    r.audience &&
    r.audience.trim().toLowerCase() !== e.audience.trim().toLowerCase()
  )
    return "Audience mismatch";
  if (!["Campaign report", "Channel performance", "Delivery"].includes(e.kind))
    return "Contextual evidence only";
  if (!e.spend) return "Missing or zero spend";
  if (e[outcomeKey(r.objective)] === null) return "Missing objective metric";
  return null;
}

type Field = "impressions" | "clicks" | "conversions" | "revenue" | "spend";
export function sumField(rows: Evidence[], field: Field) {
  if (!rows.length) return null;
  let sum = 0;
  for (const row of rows) {
    const value = row[field];
    if (value === null || !Number.isSafeInteger(value) || value < 0)
      return null;
    sum += value;
    if (!Number.isSafeInteger(sum)) return null;
  }
  return sum;
}

export function ratio(a: number | null, b: number | null, scale = 1) {
  if (
    a === null ||
    b === null ||
    a < 0 ||
    b <= 0 ||
    !Number.isFinite(a) ||
    !Number.isFinite(b)
  )
    return null;
  return (a / b) * scale;
}

export function metrics(
  rows: Evidence[],
  objective: Campaign["objective"],
  marginBps = 10000,
) {
  const spend = sumField(rows, "spend");
  const impressions = sumField(rows, "impressions");
  const clicks = sumField(rows, "clicks");
  const conversions = sumField(rows, "conversions");
  const revenue = sumField(rows, "revenue");
  return {
    impressions,
    clicks,
    conversions,
    ctr: ratio(clicks, impressions, 100),
    cpc: ratio(spend, clicks),
    cpm: ratio(spend, impressions, 1000),
    cpa: ratio(spend, conversions),
    roas: ratio(revenue, spend),
    conversionRate: ratio(conversions, clicks, 100),
    costPerOutcome: ratio(spend, sumField(rows, outcomeKey(objective))),
    breakEvenROAS: spend ? ratio(10000, marginBps) : null,
    breakEvenCPA: ratio(revenue, conversions, marginBps / 10000),
  };
}

export function candidates(request: Campaign, rows: Evidence[]) {
  const eligible = rows.filter((row) => !exclusion(row, request));
  const roas =
    request.minROAS === null ? null : thresholdFraction(request.minROAS);
  return request.rules.map((rule) => {
    const records = eligible
      .filter((row) => row.channel === rule.channel)
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const spend = sumField(records, "spend") ?? 0;
    const outcomes = sumField(records, outcomeKey(request.objective)) ?? 0;
    const conversions = sumField(records, "conversions");
    const revenue = sumField(records, "revenue");
    const reason = !records.length
      ? "Insufficient eligible performance evidence"
      : request.maxCPA !== null &&
          (!conversions ||
            BigInt(spend) > BigInt(request.maxCPA) * BigInt(conversions))
        ? "Observed CPA exceeds limit or is unavailable"
        : roas &&
            (revenue === null ||
              BigInt(revenue) * roas.denominator <
                BigInt(spend) * roas.numerator)
          ? "Observed ROAS below target or unavailable"
          : null;
    const cap = Math.min(
      rule.max ?? request.budget,
      request.budget,
      request.extrapolationReason ? request.budget : spend,
    );
    return { rule, records, spend, outcomes, cap, reason };
  });
}

export function reviewEvidence(request: Campaign, evidence: Evidence[]) {
  const groups = new Map(
    candidates(request, evidence).map((c) => [c.rule.channel, c.reason]),
  );
  return evidence.map((e) => ({
    id: e.id,
    reason: exclusion(e, request) ?? groups.get(e.channel) ?? null,
  }));
}

export function allocate(
  input: Campaign,
  rows: Evidence[],
  baseline = false,
): Plan {
  const request = requestSchema.parse(input);
  if (rows.length > maxEvidenceRows)
    throw new DomainError("Evidence contains too many records");
  if (new Set(rows.map((row) => row.id)).size !== rows.length)
    throw new DomainError("Duplicate evidence identifiers");
  const all = candidates(request, rows);
  for (const candidate of all) {
    if (candidate.reason && candidate.rule.min > 0)
      throw new DomainError(
        candidate.rule.channel +
          ": " +
          candidate.reason +
          " conflicts with required minimum",
      );
  }
  const eligible = all.filter((candidate) => !candidate.reason);
  if (!eligible.length)
    throw new DomainError(
      "No eligible channels. Check audience, currency, performance limits and decision time.",
    );

  const useBaseline = baseline && request.outcomeTarget === undefined;
  eligible.sort((a, b) => {
    const delta =
      BigInt(b.outcomes) * BigInt(a.spend) -
      BigInt(a.outcomes) * BigInt(b.spend);
    if (!useBaseline && delta !== 0n) return delta > 0n ? 1 : -1;
    return channels.indexOf(a.rule.channel) - channels.indexOf(b.rule.channel);
  });

  let remaining =
    request.budget - eligible.reduce((sum, c) => sum + c.rule.min, 0);
  if (remaining < 0)
    throw new DomainError(
      "Required minimum spending exceeds the campaign budget",
    );
  for (const candidate of eligible) {
    if (candidate.cap < candidate.rule.min)
      throw new DomainError(
        candidate.rule.channel +
          ": required minimum exceeds evidence-supported spend",
      );
  }

  let projected = eligible.reduce(
    (total, c) =>
      addFraction(total, outcomeFor(c.rule.min, c.outcomes, c.spend)),
    { numerator: 0n, denominator: 1n },
  );
  const target =
    request.outcomeTarget === undefined
      ? null
      : { numerator: BigInt(request.outcomeTarget), denominator: 1n };
  const partial = !!target || request.allowUnallocated === true;

  const allocations = eligible.map((candidate) => {
    const { rule, records, spend, outcomes, cap } = candidate;
    let extra = Math.min(remaining, cap - rule.min);
    if (target) {
      const deficit =
        target.numerator * projected.denominator - projected.numerator;
      if (deficit <= 0n || outcomes === 0) extra = 0;
      else {
        const numerator = deficit * BigInt(spend);
        const denominator = projected.denominator * BigInt(outcomes);
        const needed = (numerator + denominator - 1n) / denominator;
        if (needed < BigInt(extra)) extra = Number(needed);
      }
    } else if (partial && outcomes === 0) extra = 0;
    remaining -= extra;
    projected = addFraction(projected, outcomeFor(extra, outcomes, spend));
    const amount = rule.min + extra;
    const observations = records.map(
      (row) => (amount * row[outcomeKey(request.objective)]!) / row.spend!,
    );
    return {
      channel: rule.channel,
      amount,
      evidenceSpend: spend,
      expected: (amount * outcomes) / spend,
      observedRange:
        observations.length >= 2
          ? ([Math.min(...observations), Math.max(...observations)] as [
              number,
              number,
            ])
          : null,
      metrics: metrics(
        records,
        request.objective,
        request.contributionMarginBps,
      ),
      refs: records.map((row) => row.id),
    };
  });

  if (target && compareFraction(projected, target) < 0n)
    throw new DomainError(
      "Outcome target is infeasible within the eligible channel caps and budget.",
    );
  if (!partial && remaining > 0)
    throw new DomainError(
      "Eligible channel caps leave part of the budget unassigned. Allow unallocated budget, adjust the caps or reduce the budget.",
    );
  const allocated = request.budget - remaining;
  return {
    allocations,
    allocated,
    unallocated: remaining,
    budgetUtilization: (allocated / request.budget) * 100,
    expected: Number(projected.numerator) / Number(projected.denominator),
    objective: request.objective,
    model: "bounded-linear-v2",
  };
}
