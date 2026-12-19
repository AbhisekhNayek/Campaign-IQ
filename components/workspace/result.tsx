"use client";
import { useToast } from "./toasts";
import { DecisionFingerprint } from "./decision-fingerprint";
import { useState } from "react";
import { CircleCheck, Download, Printer } from "lucide-react";
import { Evaluation, Result, money, num } from "@/lib/model";
import { download, exportCSV } from "@/lib/client";
import { exclusion } from "@/lib/engine";
import { Button } from "@/components/ui/button";
import { DataTable, Stat } from "./common";
export function Checks({ evaluation }: { evaluation: Evaluation }) {
  return (
    <DataTable label="Independent evaluation checks">
      <table>
        <thead>
          <tr>
            {["Check", "Status", "Expected", "Actual", "Explanation"].map(
              (v) => (
                <th key={v}>{v}</th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {evaluation.checks.map((c) => (
            <tr key={c.name}>
              <td>{c.name}</td>
              <td>
                <span className="pill">{c.status}</span>
              </td>
              <td>{c.expected}</td>
              <td>{c.actual}</td>
              <td>{c.detail}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </DataTable>
  );
}
export function Allocation({ r }: { r: Result }) {
  return (
    <DataTable label="Budget allocation table">
      <table>
        <thead>
          <tr>
            <th>Channel</th>
            <th>Allocation</th>
            <th>Budget share</th>
            <th>Observed spend</th>
            <th>Projected {r.request.objective.toLowerCase()}</th>
            <th>Observed-rate range</th>
            <th>Source references</th>
          </tr>
        </thead>
        <tbody>
          {r.plan.allocations.map((a) => (
            <tr key={a.channel}>
              <td>{a.channel}</td>
              <td>{money(a.amount, r.request.currency)}</td>
              <td>{num((a.amount / r.request.budget) * 100)}%</td>
              <td>
                {a.evidenceSpend === undefined
                  ? "Unavailable"
                  : money(a.evidenceSpend, r.request.currency)}
              </td>
              <td>
                {r.request.objective === "Revenue"
                  ? money(a.expected, r.request.currency)
                  : num(a.expected)}
              </td>
              <td>
                {a.observedRange
                  ? a.observedRange
                      .map((v) =>
                        r.request.objective === "Revenue"
                          ? money(v, r.request.currency)
                          : num(v),
                      )
                      .join(" – ")
                  : "Insufficient observations"}
              </td>
              <td className="mono">{a.refs.join(", ")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </DataTable>
  );
}
const tabs = [
  "Summary",
  "Budget Allocation",
  "Performance Metrics",
  "Supporting Evidence",
  "Constraints",
  "Evaluation",
  "Execution Trace",
  "Decision Fingerprint",
];
export function Results({ r }: { r: Result }) {
  const notify = useToast();
  const [tab, setTab] = useState("Summary"),
    c = r.request.currency;
  return (
    <section id="campaign-result" className="panel results">
      <div className="panel-head">
        <div>
          <span className="micro">CAMPAIGN DECISION</span>
          <h2>{r.request.name}</h2>
        </div>
        <span className="pill">
          <CircleCheck size={13} />
          {r.evaluation.verified ? "Verified plan" : "Requires review"}
        </span>
      </div>
      <div className="tabs no-print" aria-label="Result views">
        {tabs.map((t) => (
          <button key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      <div className="panel-pad">
        {tab === "Summary" ? (
          <>
            <div className="stats">
              <Stat
                label="Allocated budget"
                value={money(r.plan.allocated, c)}
              />
              <Stat
                label={"Projected " + r.request.objective.toLowerCase()}
                value={
                  r.request.objective === "Revenue"
                    ? money(r.plan.expected, c)
                    : num(r.plan.expected)
                }
              />
              <Stat
                label="Unallocated budget"
                value={money(
                  r.plan.unallocated ?? r.request.budget - r.plan.allocated,
                  c,
                )}
              />
              <Stat
                label="Budget utilization"
                value={
                  num(
                    r.plan.budgetUtilization ??
                      (r.plan.allocated / r.request.budget) * 100,
                  ) + "%"
                }
              />
              <Stat
                label="Cited records"
                value={new Set(r.plan.allocations.flatMap((a) => a.refs)).size}
              />
            </div>
            <p className="muted">
              Estimates use pooled historical rates. The range applies
              individual source rates to the proposed spend and describes
              observed variation.{" "}
              {r.evidence.some((e) => e.synthetic)
                ? "Dataset includes synthetic observations."
                : ""}
            </p>
            {r.request.outcomeTarget !== undefined && (
              <p className="muted">
                Minimum-cost target ·{" "}
                {r.request.objective === "Revenue"
                  ? money(r.request.outcomeTarget, c)
                  : num(r.request.outcomeTarget)}{" "}
                {r.request.objective.toLowerCase()}
              </p>
            )}
            {r.evaluation.checks
              .filter(
                (check) =>
                  check.status === "Warning" && check.name === "Extrapolation",
              )
              .map((check) => (
                <p className="notice" key={check.name}>
                  Extrapolation · {check.actual}. {check.detail}
                </p>
              ))}
            <Allocation r={r} />
            {r.alternative && (
              <p className="muted">
                Channel-order baseline under the same limits ·{" "}
                {r.request.objective === "Revenue"
                  ? money(r.alternative.expected, c)
                  : num(r.alternative.expected)}{" "}
                expected {r.request.objective.toLowerCase()}.
              </p>
            )}
          </>
        ) : tab === "Budget Allocation" ? (
          <Allocation r={r} />
        ) : tab === "Performance Metrics" ? (
          <DataTable label="Campaign performance metrics">
            <table>
              <thead>
                <tr>
                  <th>Observed metric</th>
                  {r.plan.allocations.map((a) => (
                    <th key={a.channel}>{a.channel}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Object.keys(r.plan.allocations[0]?.metrics ?? {}).map(
                  (key) => (
                    <tr key={key}>
                      <td>{key}</td>
                      {r.plan.allocations.map((a) => {
                        const v = a.metrics[key as keyof typeof a.metrics];
                        return (
                          <td key={a.channel}>
                            {v === null
                              ? "Unavailable"
                              : [
                                    "cpc",
                                    "cpm",
                                    "cpa",
                                    "breakEvenCPA",
                                    "costPerOutcome",
                                  ].includes(key) &&
                                  !(
                                    key === "costPerOutcome" &&
                                    r.request.objective === "Revenue"
                                  )
                                ? money(v, c)
                                : num(v) +
                                  (["ctr", "conversionRate"].includes(key)
                                    ? "%"
                                    : ["roas", "breakEvenROAS"].includes(key)
                                      ? "×"
                                      : "")}
                          </td>
                        );
                      })}
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </DataTable>
        ) : tab === "Supporting Evidence" ? (
          <DataTable label="Supporting evidence by source">
            <table>
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Source</th>
                  <th>Provenance</th>
                  <th>Decision</th>
                </tr>
              </thead>
              <tbody>
                {r.evidence.map((e) => (
                  <tr key={e.id}>
                    <td>{e.id}</td>
                    <td>{e.source}</td>
                    <td>{e.provenance}</td>
                    <td>
                      {exclusion(e, r.request) ??
                        (r.plan.allocations.some((a) => a.refs.includes(e.id))
                          ? "Cited"
                          : "Channel failed performance threshold")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataTable>
        ) : tab === "Constraints" ? (
          <>
            <div className="sample-list">
              {r.request.rules.map((s) => (
                <div key={s.channel}>
                  <b>{s.channel}</b>
                  <span>
                    {money(s.min, c)} –{" "}
                    {s.max === null ? "Unbounded" : money(s.max, c)}
                  </span>
                </div>
              ))}
            </div>
            <p>
              Maximum CPA ·{" "}
              {r.request.maxCPA === null ? "Unset" : money(r.request.maxCPA, c)}{" "}
              &nbsp; Minimum ROAS · {r.request.minROAS ?? "Unset"}
            </p>
          </>
        ) : tab === "Decision Fingerprint" ? (
          <DecisionFingerprint key={r.id} result={r} />
        ) : tab === "Evaluation" ? (
          <Checks evaluation={r.evaluation} />
        ) : (
          <div className="trace-list">
            {r.trace.map((t) => (
              <details key={t.stage}>
                <summary>
                  {t.stage} · {t.status}{" "}
                  <small>
                    {t.duration === null ? "In progress" : t.duration + " ms"}
                  </small>
                </summary>
                <pre>{JSON.stringify(t, null, 2)}</pre>
              </details>
            ))}
          </div>
        )}
      </div>
      <div className="export-row no-print">
        <Button
          variant="outline"
          size="sm"
          onClick={() => download("campaign-plan.json", r)}
        >
          <Download size={13} />
          Plan JSON
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            exportCSV(r);
            notify("Allocation CSV download started");
          }}
        >
          Allocation CSV
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => download("verification.json", r.evaluation)}
        >
          Verification report
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => download("execution-trace.json", r.trace)}
        >
          Trace JSON
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setTab("Summary");
            requestAnimationFrame(() => window.print());
          }}
        >
          <Printer size={14} />
          Print plan
        </Button>
      </div>
    </section>
  );
}
