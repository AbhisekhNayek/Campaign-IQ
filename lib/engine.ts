import { Campaign, Channel, Evidence, Plan, channels } from "./model";
import {thresholdFraction} from "./decimal";
import { atOrBefore } from "./instant";
export const engineVersion = "1.1.0";
export class DomainError extends Error {}
export function temporalReason(e: Evidence, asOf: string) {
  if (!Number.isFinite(Date.parse(asOf))) return "Set a valid decision cutoff";
  if (!e.availableAt) return "Missing availability timestamp";
  if (e.reportDate > new Date(asOf).toISOString().slice(0, 10))
    return "Reporting period is in the future";
  if(e.context?.type==="Delivery"){
    if(e.context.periodStart>e.context.periodEnd)return "Delivery period ends before it starts";
    if(e.context.periodEnd>e.reportDate)return "Delivery period extends beyond the reporting date";
  }
  if (!atOrBefore(e.availableAt,asOf))
    return "Source was unavailable at decision time";
  if (e.reportDate > new Date(e.availableAt).toISOString().slice(0, 10))
    return "Availability precedes reporting date";
  return null;
}
export const outcomeKey = (o: Campaign["objective"]) =>
  o === "Conversions" ? "conversions" : o === "Clicks" ? "clicks" : "revenue";
export function exclusion(e: Evidence, r: Campaign) {
  return (
    temporalReason(e, r.asOf) ??
    (!r.rules.some((x) => x.channel === e.channel)
      ? "Channel is excluded"
      : e.currency !== r.currency
        ? "Currency mismatch"
        : r.audience &&
            r.audience.trim().toLowerCase() !== e.audience.toLowerCase()
          ? "Audience mismatch"
          : !["Campaign report", "Channel performance", "Delivery"].includes(
                e.kind,
              )
            ? "Contextual evidence only"
            : !e.spend
              ? "Missing or zero spend"
              : e[outcomeKey(r.objective)] === null
                ? "Missing objective metric"
                : null)
  );
}
type Field = "impressions" | "clicks" | "conversions" | "revenue" | "spend";
export const sumField = (rows: Evidence[], field: Field) =>
  rows.length && rows.every((e) => e[field] !== null)
    ? rows.reduce((a, e) => a + e[field]!, 0)
    : null;
export const ratio = (a: number | null, b: number | null, m = 1) =>
  a === null || b === null || b === 0 ? null : (a / b) * m;
export function metrics(rows: Evidence[], objective: Campaign["objective"]) {
  const [spend, impressions, clicks, conversions, revenue] = (
    ["spend", "impressions", "clicks", "conversions", "revenue"] as Field[]
  ).map((f) => sumField(rows, f));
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
    breakEvenROAS: spend ? 1 : null,
    breakEvenCPA: ratio(revenue, conversions),
  };
}
export function candidates(r: Campaign, rows: Evidence[]) {
  const threshold=r.minROAS===null?null:thresholdFraction(r.minROAS);
  return r.rules.map((rule) => {
    const records = rows
      .filter((e) => e.channel === rule.channel && !exclusion(e, r))
      .sort((a, b) => a.id.localeCompare(b.id, "en"));
    const m = metrics(records, r.objective);
    const spend=sumField(records,"spend")??0;
    const revenue=sumField(records,"revenue");
    const reason = !records.length
      ? "Insufficient eligible performance evidence"
      : r.maxCPA !== null && (m.cpa === null || m.cpa > r.maxCPA)
        ? "Observed CPA exceeds limit or is unavailable"
        : threshold && (revenue===null || BigInt(revenue)*threshold.denominator<BigInt(spend)*threshold.numerator)
          ? "Observed ROAS below target or unavailable"
          : null;
    return {
      rule,
      records,
      metrics: m,
      reason,
      numerator: sumField(records, outcomeKey(r.objective)) ?? 0,
      denominator: spend,
    };
  });
}
export function reviewEvidence(request:Campaign,evidence:Evidence[]) {
 const groups=new Map(candidates(request,evidence).map(c=>[c.rule.channel,c.reason]));
 return evidence.map(e=>({id:e.id,reason:exclusion(e,request)??groups.get(e.channel)??null}));
}
export function allocate(
  r: Campaign,
  rows: Evidence[],
  alternative = false,
): Plan {
  const all = candidates(r, rows);
  for (const c of all)
    if (c.reason && c.rule.min > 0)
      throw new DomainError(
        c.rule.channel + ": " + c.reason + " conflicts with required minimum",
      );
  const eligible = all
    .filter((c) => !c.reason)
    .sort((a, b) => {
      const delta =
        BigInt(b.numerator) * BigInt(a.denominator) -
        BigInt(a.numerator) * BigInt(b.denominator);
      return !alternative && delta !== 0n
        ? delta > 0n
          ? 1
          : -1
        : channels.indexOf(a.rule.channel) - channels.indexOf(b.rule.channel);
    });
  if (!eligible.length)
    throw new DomainError(
      "No eligible channels. Check audience, currency, performance limits and decision time.",
    );
  let remaining = r.budget - eligible.reduce((a, c) => a + c.rule.min, 0);
  if (remaining < 0)
    throw new DomainError(
      "Required minimum spending exceeds the campaign budget",
    );
  const allocations = eligible.map((c) => {
    const extra = Math.min(remaining, (c.rule.max ?? r.budget) - c.rule.min);
    const amount = c.rule.min + extra;
    remaining -= extra;
    const observations = c.records.map(
      (e) => (amount * e[outcomeKey(r.objective)]!) / e.spend!,
    );
    const observedRange: [number, number] | null =
      observations.length >= 2
        ? [Math.min(...observations), Math.max(...observations)]
        : null;
    return {
      channel: c.rule.channel as Channel,
      amount,
      expected: (amount * c.numerator) / c.denominator,
      observedRange,
      metrics: c.metrics,
      refs: c.records.map((e) => e.id),
    };
  });
  if (remaining > 0)
    throw new DomainError(
      "Eligible channel caps leave part of the budget unassigned. Increase caps, select eligible channels or reduce the budget.",
    );
  return {
    allocations,
    allocated: r.budget,
    expected: allocations.reduce((a, c) => a + c.expected, 0),
    objective: r.objective,
    model: "bounded-linear-v1",
  };
}
