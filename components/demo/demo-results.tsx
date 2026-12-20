"use client";

import { useState } from "react";
import { Download, FlaskConical, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DataTable,
  ErrorBox,
  Field,
  Stat,
} from "@/components/workspace/common";
import { Checks } from "@/components/workspace/result";
import { PlanComparison } from "@/components/workspace/comparison";
import { download, errText, post } from "@/lib/client";
import { labCases, type LabCase } from "@/lib/integrity-lab";
import { demoChannels, demoLaterCutoff, type DemoCase } from "@/lib/live-demo";
import { money, num, type Evaluation, type Result } from "@/lib/model";
import type { TemporalComparison } from "@/lib/scenarios";
import type { ComparablePlan } from "@/lib/plan-comparison";

function demoMoney(minor: number) {
  return money(minor, "INR", minor % 100 === 0 ? 0 : 2);
}

export function DemoAllocation({
  result,
  print = false,
}: {
  result: Result;
  print?: boolean;
}) {
  return (
    <>
      <div className="stats demo-stats">
        <Stat
          label="Allocated budget"
          value={demoMoney(result.plan.allocated)}
        />
        <Stat label="Projected conversions" value={num(result.plan.expected)} />
        <Stat
          label="Unallocated budget"
          value={demoMoney(
            result.plan.unallocated ??
              result.request.budget - result.plan.allocated,
          )}
        />
      </div>
      <DataTable
        label={print ? "Printable allocation" : "Demo budget allocation"}
      >
        <table>
          <thead>
            <tr>
              <th>Channel</th>
              <th>Allocated</th>
              <th>Projected conversions</th>
              <th>Cited evidence</th>
            </tr>
          </thead>
          <tbody>
            {result.plan.allocations.map((row) => (
              <tr key={row.channel}>
                <th scope="row">{demoChannels[row.channel]}</th>
                <td>{demoMoney(row.amount)}</td>
                <td>{num(row.expected)}</td>
                <td className="mono">{row.refs.join(", ") || "None"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataTable>
      <p className="muted">
        Projections apply pooled historical conversion rates to proposed spend.
        All observations and outcomes are synthetic examples.
      </p>
    </>
  );
}

export function DemoExports({ result }: { result: Result }) {
  return (
    <div className="demo-exports">
      <Button size="sm" variant="outline" onClick={() => window.print()}>
        <Printer size={15} /> Print campaign plan
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() =>
          download("campaigniq-demo-verification.json", {
            synthetic: true,
            executionId: result.id,
            fingerprint: result.fingerprint,
            engineVersion: result.engineVersion,
            request: result.request,
            ...result.evaluation,
          })
        }
      >
        <Download size={15} /> Export verification report
      </Button>
    </div>
  );
}

export function DemoPrintout({ result }: { result: Result }) {
  const refs = new Set(result.plan.allocations.flatMap((row) => row.refs));
  return (
    <article className="demo-print stack" aria-label="Printable campaign plan">
      <header className="stack">
        <p className="micro">CAMPAIGNIQ / CAMPAIGN PLAN</p>
        <h1>{result.request.name}</h1>
        <p>Synthetic demonstration · Maximize expected conversions</p>
        <dl className="demo-facts">
          <div>
            <dt>Authorized budget</dt>
            <dd>{demoMoney(result.request.budget)}</dd>
          </div>
          <div>
            <dt>Decision cutoff (UTC)</dt>
            <dd>{utc(result.request.asOf)}</dd>
          </div>
          <div>
            <dt>Campaign dates</dt>
            <dd>
              {result.request.start} to {result.request.end}
            </dd>
          </div>
          <div>
            <dt>Audience</dt>
            <dd>{result.request.audience}</dd>
          </div>
        </dl>
      </header>
      <DemoAllocation result={result} print />
      <section className="stack">
        <h2>Spending constraints</h2>
        <p>
          {result.request.rules
            .map(
              (rule) =>
                demoChannels[rule.channel] +
                " " +
                demoMoney(rule.min) +
                "–" +
                (rule.max === null ? "unbounded" : demoMoney(rule.max)),
            )
            .join(" · ")}
        </p>
        <h2>Evidence and verification</h2>
        <p>
          Synthetic retail acquisition ledger · cited reports and publication
          times
        </p>
        <ul>
          {result.evidence
            .filter((row) => refs.has(row.id))
            .map((row) => (
              <li key={row.id}>
                {row.id} · {demoChannels[row.channel]} · {utc(row.availableAt)}
              </li>
            ))}
        </ul>
        <p>
          <strong>
            {result.evaluation.verified
              ? "Independently verified"
              : "Requires review"}
          </strong>{" "}
          ·{" "}
          {
            result.evaluation.checks.filter((row) => row.status === "Passed")
              .length
          }{" "}
          of {result.evaluation.checks.length} checks passed
        </p>
        <p className="mono">
          Engine {result.engineVersion} · Execution {result.id}
          <br />
          Fingerprint {result.fingerprint}
        </p>
      </section>
    </article>
  );
}

export function DemoIntegrity({ caseId }: { caseId: DemoCase }) {
  const [kind, setKind] = useState<LabCase>("budget");
  const [trial, setTrial] = useState<{
    evaluation: Evaluation;
    description: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function evaluateCopy() {
    setError("");
    setTrial(null);
    setBusy(true);
    try {
      setTrial(
        await post<{ evaluation: Evaluation; description: string }>("demo", {
          operation: "trial",
          caseId,
          kind,
        }),
      );
    } catch (cause) {
      setError(errText(cause));
    } finally {
      setBusy(false);
    }
  }
  const failures = trial?.evaluation.checks.filter(
    (check) =>
      check.status === "Failed" || check.status === "Insufficient evidence",
  );
  return (
    <div className="demo-subpanel stack">
      <h3>Test a copy of the plan</h3>
      <form
        className="demo-form"
        onSubmit={(event) => {
          event.preventDefault();
          void evaluateCopy();
        }}
      >
        <Field label="Trial modification">
          <select
            value={kind}
            disabled={busy}
            onChange={(event) => {
              setKind(event.target.value as LabCase);
              setTrial(null);
              setError("");
            }}
          >
            {labCases.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </Field>
        <Button disabled={busy}>
          <FlaskConical size={15} />{" "}
          {busy ? "Evaluating copy…" : "Evaluate modified copy"}
        </Button>
      </form>
      <ErrorBox message={error} />
      {trial && (
        <>
          <p role="status">
            <strong>
              {trial.evaluation.verified ? "Trial verified" : "Trial rejected"}
            </strong>{" "}
            · {failures?.length} failed or insufficient checks. The original
            plan remains verified.
          </p>
          <p className="muted">{trial.description}</p>
          {failures?.length ? (
            <Checks evaluation={{ ...trial.evaluation, checks: failures }} />
          ) : null}
        </>
      )}
    </div>
  );
}

export function DemoScenario({
  caseId,
  result,
}: {
  caseId: DemoCase;
  result: Result;
}) {
  const [budget, setBudget] = useState("75000");
  const [comparison, setComparison] = useState<
    [ComparablePlan, ComparablePlan] | null
  >(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function compare() {
    setComparison(null);
    setError("");
    setBusy(true);
    try {
      const {
        scenarios: [baseline, changed],
      } = await post<{
        scenarios: { result?: ComparablePlan; error?: { message: string } }[];
      }>("demo", {
        operation: "scenario",
        caseId,
        budget: Number(budget) * 100,
      });
      if (!baseline.result || !changed.result)
        throw new Error(
          baseline.error?.message ??
            changed.error?.message ??
            "Comparison unavailable.",
        );
      setComparison([baseline.result, changed.result]);
    } catch (cause) {
      setError(errText(cause));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <p className="muted">
        Compare the {demoMoney(result.request.budget)} plan with a different
        budget using the same channel limits and evidence.
      </p>
      <form
        className="demo-form"
        onSubmit={(event) => {
          event.preventDefault();
          void compare();
        }}
      >
        <Field label="Comparison budget (INR)">
          <input
            type="number"
            min="1"
            max="1000000000"
            step="1"
            value={budget}
            disabled={busy}
            required
            onChange={(event) => {
              setBudget(event.target.value);
              setComparison(null);
              setError("");
            }}
          />
        </Field>
        <Button disabled={busy}>
          {busy ? "Comparing…" : "Compare budgets"}
        </Button>
      </form>
      <ErrorBox message={error} />
      {comparison && (
        <PlanComparison
          from={comparison[0]}
          to={comparison[1]}
          label="Budget scenario changes"
        />
      )}
    </>
  );
}

export function utc(value: string | null) {
  return value ? value.replace("T", " ").replace(/Z$/, " UTC") : "Unknown";
}

export function DemoTemporal({
  result,
  openTemporalCase,
}: {
  result: Result;
  openTemporalCase: () => void;
}) {
  const [comparison, setComparison] = useState<TemporalComparison | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const early = comparison?.snapshots[0];
  const late = comparison?.snapshots[1];
  const exclusions = result.trace.find(
    (row) => row.stage === "Temporal validation",
  )?.outputs.excluded;
  const hasLateReports = result.evidence.some((row) => row.id === "DEMO-D03");
  async function compare() {
    setBusy(true);
    setError("");
    try {
      setComparison(
        await post<TemporalComparison>("demo", {
          operation: "timeline",
          caseId: "temporal",
        }),
      );
    } catch (cause) {
      setError(errText(cause));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <p className="muted">
        Reports published after the decision cutoff are excluded. Moving the
        cutoff forward reconstructs the decision with the information available
        then.
      </p>
      {hasLateReports ? (
        <>
          <dl className="demo-facts">
            <div>
              <dt>Original cutoff</dt>
              <dd>{utc(result.request.asOf)}</dd>
            </div>
            <div>
              <dt>Later cutoff</dt>
              <dd>{utc(demoLaterCutoff)}</dd>
            </div>
            <div>
              <dt>Excluded at original cutoff</dt>
              <dd>
                {typeof exclusions === "number" ? exclusions : "Unavailable"}
              </dd>
            </div>
          </dl>
          <Button disabled={busy} onClick={() => void compare()}>
            {busy ? "Reconstructing…" : "Compare evidence cutoffs"}
          </Button>
          <ErrorBox message={error} />
          {early && late && (
            <>
              <p role="status">
                <strong>
                  {comparison.newlyAvailable.length} newly available reports
                </strong>
              </p>
              <DataTable label="Evidence at both cutoffs">
                <table>
                  <thead>
                    <tr>
                      <th>Evidence</th>
                      <th>Published (UTC)</th>
                      <th>Original cutoff</th>
                      <th>Later cutoff</th>
                    </tr>
                  </thead>
                  <tbody>
                    {early.evidence.map((row, index) => (
                      <tr key={row.id}>
                        <th scope="row">{row.id}</th>
                        <td>{utc(row.availableAt)}</td>
                        <td>{row.reason ?? "Included"}</td>
                        <td>{late.evidence[index].reason ?? "Included"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </DataTable>
              {early.result && late.result ? (
                <PlanComparison
                  from={early.result}
                  to={late.result}
                  label="Decision changes across cutoffs"
                />
              ) : (
                <ErrorBox
                  message={
                    early.error?.message ??
                    late.error?.message ??
                    "Comparison unavailable."
                  }
                />
              )}
            </>
          )}
        </>
      ) : (
        <Button onClick={openTemporalCase}>Open Temporal Safety case</Button>
      )}
    </>
  );
}
