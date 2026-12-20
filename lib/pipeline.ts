import { createHash, randomUUID } from "node:crypto";
import {
  allocate,
  candidates,
  engineVersion,
  temporalReason,
  DomainError,
} from "./engine";
import { evaluate } from "./evaluator";
import {
  Evidence,
  Result,
  RunInput,
  Stage,
  Trace,
  requestSchema,
  datasetSchema,
  Plan,
  Evaluation,
  stages,
} from "./model";
import { canonicalEvidence } from "./fingerprint";
import { decisionFingerprint } from "./decision-fingerprint";
import type { DecisionFingerprint } from "./reproducibility";
export const fingerprint = (rows: Evidence[]) =>
  createHash("sha256").update(canonicalEvidence(rows)).digest("hex");
export function finalizePlan(plan: Plan, evaluation: Evaluation) {
  if (!evaluation.verified)
    throw new DomainError(
      "Independent verification failed: " +
        evaluation.checks
          .filter(
            (c) =>
              c.status === "Failed" || c.status === "Insufficient evidence",
          )
          .map((c) => c.name)
          .join(", "),
    );
  return plan;
}
export async function runCampaign(
  input: RunInput,
  emit: (e: Trace) => void = () => {},
): Promise<Result & { reproducibility: DecisionFingerprint }> {
  const clock = performance.now();
  const elapsed = () => Number((performance.now() - clock).toFixed(3));
  const evidence = datasetSchema.parse(input.evidence);
  const id = randomUUID(),
    created = new Date().toISOString(),
    fp = fingerprint(evidence),
    trace: Trace[] = [];
  async function stage<T>(
    name: Stage,
    inputs: Record<string, unknown>,
    fn: () => T,
    summary: (v: T) => Record<string, unknown>,
    refs: string[] = [],
    resultRefs?: (value: T) => string[],
  ): Promise<T> {
    const t = performance.now();
    const row: Trace = {
      executionId: id,
      stage: name,
      status: "Running",
      started: new Date().toISOString(),
      finished: null,
      duration: null,
      offsetMs: elapsed(),
      inputs,
      outputs: {},
      refs,
      validation: "Pending",
      error: null,
      engineVersion,
      fingerprint: fp,
    };
    emit({ ...row });
    await new Promise<void>((resolve) => setImmediate(resolve));
    try {
      const value = fn();
      row.outputs = summary(value);
      if (resultRefs) row.refs = resultRefs(value);
      row.status = "Completed";
      row.validation =
        row.outputs.verified === false ? "Review required" : "Completed";
      return value;
    } catch (e) {
      row.status = "Failed";
      row.error =
        e instanceof DomainError ? e.message : "Stage could not finish";
      row.validation = "Failed";
      throw e;
    } finally {
      row.finished = new Date().toISOString();
      row.duration = Number((performance.now() - t).toFixed(3));
      row.elapsedMs = elapsed();
      trace.push(row);
      emit({ ...row });
      if (row.status === "Failed") {
        for (const pending of stages.slice(stages.indexOf(name) + 1)) {
          const skipped: Trace = {
            ...row,
            stage: pending,
            status: "Skipped",
            started: row.finished,
            finished: row.finished,
            duration: 0,
            offsetMs: row.elapsedMs,
            inputs: {},
            outputs: {},
            refs: [],
            validation: "Blocked by " + name,
            error: null,
          };
          trace.push(skipped);
          emit({ ...skipped });
        }
      }
    }
  }
  await stage(
    "Marketing request",
    { mode: "Structured configuration" },
    () => input.request,
    (request) => ({ budget: request.budget, currency: request.currency }),
  );
  const r = await stage(
    "Request understanding",
    { objective: input.request.objective },
    () => requestSchema.parse(input.request),
    (validated) => ({
      validated: true,
      channelCount: validated.rules.length,
      objective: validated.objective,
      budgetMinor: validated.budget,
      currency: validated.currency,
      asOf: validated.asOf,
      outcomeTarget: validated.outcomeTarget ?? null,
      channelLimits: validated.rules,
    }),
  );
  await stage(
    "Evidence retrieval",
    { fingerprint: fp },
    () => evidence,
    (x) => ({ records: x.length }),
    evidence.map((e) => e.id),
  );
  const temporal = await stage(
    "Temporal validation",
    { asOf: r.asOf, records: evidence.length },
    () => {
      const included: Evidence[] = [],
        excluded: { id: string; reason: string }[] = [];
      for (const row of evidence) {
        const reason = temporalReason(row, r.asOf);
        if (reason) excluded.push({ id: row.id, reason });
        else included.push(row);
      }
      return { included, excluded };
    },
    ({ included, excluded }) => ({
      eligible: included.length,
      excluded: excluded.length,
      exclusions: excluded,
    }),
    [],
    (value) => value.included.map((row) => row.id),
  );
  const timely = temporal.included;
  const plan = await stage(
    "Reasoning engine",
    {
      objective: r.objective,
      budgetMinor: r.budget,
      records: timely.length,
      maxCPA: r.maxCPA,
      minROAS: r.minROAS,
      outcomeTarget: r.outcomeTarget ?? null,
    },
    () => allocate(r, timely),
    (x) => ({
      model: x.model,
      expected: x.expected,
      citedRecords: new Set(x.allocations.flatMap((row) => row.refs)).size,
      fundingOrder: x.allocations.map((row) => row.channel),
      channels: candidates(r, timely).map((c) => ({
        channel: c.rule.channel,
        eligible: !c.reason,
        reason: c.reason,
        observedSpendMinor: c.spend,
        observedOutcomes: c.records.length ? c.outcomes : null,
        rateBasis: c.spend ? c.outcomes + " / " + c.spend : null,
        floorMinor: c.rule.min,
        effectiveCapMinor: c.cap,
        allocatedMinor:
          x.allocations.find((row) => row.channel === c.rule.channel)?.amount ??
          0,
        projectedOutcome:
          x.allocations.find((row) => row.channel === c.rule.channel)
            ?.expected ?? null,
      })),
    }),
    timely.map((e) => e.id),
  );
  const alternative = await stage(
    "Campaign decision",
    { model: plan.model },
    () => (r.outcomeTarget === undefined ? allocate(r, timely, true) : null),
    (x) => ({
      allocated: plan.allocated,
      unallocated: plan.unallocated,
      alternativeExpected: x?.expected ?? null,
    }),
    plan.allocations.flatMap((a) => a.refs),
  );
  const evaluation = await stage(
    "Independent evaluator",
    { plan: plan.model },
    () => evaluate(r, evidence, plan),
    (x) => ({
      verified: x.verified,
      checks: x.checks.length,
      failedChecks: x.checks.filter(
        (check) =>
          check.status === "Failed" || check.status === "Insufficient evidence",
      ).length,
      findings: x.checks.filter(
        (check) =>
          check.status === "Failed" ||
          check.status === "Warning" ||
          check.status === "Insufficient evidence",
      ),
    }),
    [...new Set(plan.allocations.flatMap((row) => row.refs))],
  );
  const reproducibility = await stage(
    "Final campaign plan",
    { verified: evaluation.verified },
    () =>
      decisionFingerprint(
        r,
        fp,
        engineVersion,
        finalizePlan(plan, evaluation),
        alternative,
      ),
    (x) => ({
      allocated: plan.allocated,
      objective: plan.objective,
      decision: x.decision,
    }),
    [...new Set(plan.allocations.flatMap((row) => row.refs))],
  );
  return {
    id,
    created,
    engineVersion,
    fingerprint: fp,
    request: r,
    evidence,
    plan,
    evaluation,
    trace,
    alternative,
    reproducibility,
  };
}
