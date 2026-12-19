"use client";
import { useState } from "react";
import { Play, Plus } from "lucide-react";
import { Result, Campaign, money, num } from "@/lib/model";
import { errText, post } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { useToast } from "./toasts";
import { useWorkspace } from "./state";
import { Heading, ErrorBox } from "./common";
import { CampaignForm } from "./form";
import { PlanComparison } from "./comparison";
type Outcome = { result?: Result; error?: { message: string } };
export default function Simulator() {
  const { draft, evidence } = useWorkspace(),
    [cases, setCases] = useState<Campaign[]>([
      draft,
      { ...draft, budget: Math.max(1, Math.round(draft.budget * 0.8)) },
    ]),
    [out, setOut] = useState<Outcome[]>([]),
    [baseline, setBaseline] = useState(0),
    [busy, setBusy] = useState(false),
    notify = useToast(),
    [error, setError] = useState("");
  async function run() {
    setBusy(true);
    setError("");
    setOut([]);
    try {
      const x = await post<{ scenarios: Outcome[] }>("campaigns/simulate", {
        scenarios: cases,
        evidence,
      });
      setOut(x.scenarios);
      const completed = x.scenarios.filter((item) => item.result).length;
      notify(
        completed + " of " + x.scenarios.length + " scenarios produced a plan",
      );
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  const completed = out.flatMap((item, index) =>
    item.result ? [{ index, result: item.result }] : [],
  );
  const base =
    completed.find((item) => item.index === baseline) ?? completed[0];
  const label = (index: number) =>
    "Scenario " + String.fromCharCode(65 + index);
  return (
    <>
      <Heading
        title="Scenario Simulator"
        desc="Compare spending limits and objectives against the same evidence dataset."
      />
      <div className="toolbar">
        <Button disabled={busy} onClick={run}>
          <Play size={14} />
          {busy ? "Comparing…" : "Compare scenarios"}
        </Button>
        <Button
          variant="outline"
          disabled={cases.length >= 5 || busy}
          onClick={() => {
            setCases([...cases, { ...draft }]);
            setOut([]);
          }}
        >
          <Plus size={15} />
          Add scenario
        </Button>
        <span className="muted">{evidence.length} evidence records</span>
      </div>
      <ErrorBox message={error} />
      <div className="scenario-grid">
        {cases.map((r, i) => {
          const result = out[i]?.result;
          return (
            <section className="panel" key={i}>
              <div className="panel-head">
                <h2>Scenario {String.fromCharCode(65 + i)}</h2>
                {i > 1 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setCases(cases.filter((_, j) => j !== i));
                      setOut([]);
                    }}
                  >
                    Remove
                  </Button>
                )}
              </div>
              <div className="panel-pad">
                <fieldset disabled={busy}>
                  <CampaignForm
                    compact
                    value={r}
                    onChange={(v) => {
                      setCases(cases.map((x, j) => (j === i ? v : x)));
                      setOut([]);
                    }}
                  />
                </fieldset>
                <ErrorBox message={out[i]?.error?.message ?? ""} />
                {result && (
                  <div className="scenario-result">
                    <span className="pill">
                      {result.evaluation.verified
                        ? "Verified"
                        : "Requires review"}
                    </span>
                    <h3>
                      {money(result.plan.allocated, r.currency)} allocated
                    </h3>
                    <p>
                      {r.objective === "Revenue"
                        ? money(result.plan.expected, r.currency)
                        : num(result.plan.expected)}{" "}
                      projected {r.objective.toLowerCase()}
                    </p>
                    <p>
                      {money(
                        result.plan.unallocated ??
                          r.budget - result.plan.allocated,
                        r.currency,
                      )}{" "}
                      unallocated ·{" "}
                      {num(
                        result.plan.budgetUtilization ??
                          (result.plan.allocated / r.budget) * 100,
                      )}
                      % utilized
                    </p>
                    {result.evaluation.checks.some(
                      (check) =>
                        check.name === "Extrapolation" &&
                        check.status === "Warning",
                    ) && (
                      <p className="notice">
                        This scenario projects above observed spend on at least
                        one channel.
                      </p>
                    )}
                    <p>
                      Cost per outcome ·{" "}
                      {result.plan.expected
                        ? r.objective === "Revenue"
                          ? num(result.plan.allocated / result.plan.expected) +
                            "×"
                          : money(
                              result.plan.allocated / result.plan.expected,
                              r.currency,
                            )
                        : "Unavailable"}
                    </p>
                    {result.plan.allocations.map((a) => (
                      <div className="stage-line" key={a.channel}>
                        <span>{a.channel}</span>
                        <b>{money(a.amount, r.currency)}</b>
                      </div>
                    ))}
                    <small>
                      Based on{" "}
                      {result.plan.allocations.reduce(
                        (s, a) => s + a.refs.length,
                        0,
                      )}{" "}
                      eligible source records. Observed rates may change with
                      spend.{" "}
                      {evidence.some((e) => e.synthetic)
                        ? "Includes synthetic evidence."
                        : ""}
                    </small>
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>
      {base && (
        <div className="stack">
          <div className="toolbar">
            <label>
              Comparison baseline{" "}
              <select
                value={base.index}
                onChange={(event) => setBaseline(Number(event.target.value))}
              >
                {completed.map((item) => (
                  <option key={item.index} value={item.index}>
                    {label(item.index)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {completed
            .filter((item) => item !== base)
            .map((item) => (
              <PlanComparison
                key={item.index}
                from={base.result}
                to={item.result}
                label={label(item.index) + " vs " + label(base.index)}
              />
            ))}
          {completed.length === 1 && (
            <p className="muted">
              A second feasible plan is needed to calculate changes.
            </p>
          )}
        </div>
      )}
    </>
  );
}
