"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, RotateCcw } from "lucide-react";
import { Brand } from "@/components/brand";
import { PublicTheme } from "@/components/public-theme";
import { Button } from "@/components/ui/button";
import { DataTable, ErrorBox } from "@/components/workspace/common";
import { Checks } from "@/components/workspace/result";
import { consumeCampaign } from "@/lib/campaign-stream";
import { errText } from "@/lib/client";
import { exclusion } from "@/lib/engine";
import { mergeTrace } from "@/lib/execution-observability";
import {
  demoCases,
  demoChannels,
  liveDemoInput,
  type DemoCase,
} from "@/lib/live-demo";
import { money, num, stages, type Result, type Trace } from "@/lib/model";
import {
  DemoAllocation,
  DemoExports,
  DemoIntegrity,
  DemoPrintout,
  DemoScenario,
  DemoTemporal,
  utc,
} from "./demo-results";

const steps = [
  "Marketing request",
  "Evidence selection",
  "Agent execution",
  "Budget allocation",
  "Independent verification",
  "Scenario comparison",
  "Temporal analysis",
] as const;
const initialSteps: Record<DemoCase, number> = {
  growth: 0,
  temporal: 6,
  integrity: 4,
};

export function LiveDemo() {
  const [caseId, setCase] = useState<DemoCase>("growth");
  const [session, setSession] = useState(0);
  return (
    <div className="live-demo">
      <div className="demo-screen">
        <header className="demo-nav">
          <div className="demo-width">
            <Brand />
            <div className="demo-actions">
              <PublicTheme />
              <Button asChild size="sm" variant="outline">
                <Link href="/workspace">
                  Workspace <ArrowUpRight size={14} />
                </Link>
              </Button>
            </div>
          </div>
        </header>
        <section className="demo-intro demo-width">
          <div>
            <span className="pill">Synthetic data · No Gemini required</span>
            <h1>CampaignIQ live demo</h1>
            <p className="muted">
              Run a campaign, follow the evidence, and put the plan to the test
              in about three minutes.
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setCase("growth");
              setSession((value) => value + 1);
            }}
          >
            <RotateCcw size={14} /> Reset demo
          </Button>
        </section>
        <div className="demo-width">
          <div
            className="demo-cases"
            role="group"
            aria-label="Synthetic demo cases"
          >
            {demoCases.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={caseId === item.id}
                onClick={() => setCase(item.id)}
              >
                <strong>{item.title}</strong>
                <span>{item.description}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <DemoSession
        key={caseId + session}
        caseId={caseId}
        openTemporalCase={() => setCase("temporal")}
      />
    </div>
  );
}

function DemoSession({
  caseId,
  openTemporalCase,
}: {
  caseId: DemoCase;
  openTemporalCase: () => void;
}) {
  const [step, setStep] = useState(initialSteps[caseId]);
  const [guided, setGuided] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [trace, setTrace] = useState<Trace[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const focusStep = useRef(false);
  const { request, evidence } = liveDemoInput(caseId);

  useEffect(() => {
    if (!focusStep.current) return;
    focusStep.current = false;
    document.getElementById("demo-step-" + step)?.focus();
  }, [step]);

  useEffect(() => {
    const controller = new AbortController();
    async function run() {
      try {
        const response = await fetch("/api/demo", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/x-ndjson",
          },
          body: JSON.stringify({ operation: "run", caseId }),
          signal: controller.signal,
        });
        const completed = await consumeCampaign(response, (event) => {
          if (!controller.signal.aborted)
            setTrace((current) => mergeTrace(current, event));
        });
        if (!controller.signal.aborted) setResult(completed);
      } catch (cause) {
        if (!controller.signal.aborted) setError(errText(cause));
      }
    }
    void run();
    return () => controller.abort();
  }, [caseId, attempt]);

  const shownTrace = result?.trace ?? trace;
  function showStep(index: number) {
    if (index === step) return;
    focusStep.current = true;
    setStep(index);
  }

  function restartTour() {
    setGuided(true);
    showStep(0);
  }
  function skipTour() {
    if (step < 3) showStep(3);
    setGuided(false);
  }
  const runStatus = error
    ? "Execution interrupted"
    : result
      ? "Plan independently verified"
      : "Running deterministic planner…";
  return (
    <>
      <main
        id="main"
        tabIndex={-1}
        className="demo-width demo-work demo-screen"
      >
        <aside className="demo-steps">
          <div className="demo-steps-head">
            <h2>{guided ? "Guided tour" : "Explore the results"}</h2>
            {guided && (
              <span className="mono muted">
                {step + 1} / {steps.length}
              </span>
            )}
          </div>
          <nav aria-label="Demo steps">
            {steps.map((label, index) => (
              <button
                key={label}
                type="button"
                aria-current={step === index ? "step" : undefined}
                onClick={() => showStep(index)}
              >
                <span aria-hidden="true">{index + 1}</span>
                {label}
              </button>
            ))}
          </nav>
          <div className="demo-tour-actions">
            {guided && (
              <Button size="sm" variant="ghost" onClick={skipTour}>
                Skip tour
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={restartTour}>
              Restart tour
            </Button>
          </div>
        </aside>
        <div className="demo-content">
          <div className="demo-run-state">
            <span role="status">{runStatus}</span>
            {result && <DemoExports result={result} />}
          </div>
          {error && (
            <div className="stack">
              <ErrorBox message={error} />
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setTrace([]);
                  setError("");
                  setAttempt((value) => value + 1);
                }}
              >
                Retry case
              </Button>
            </div>
          )}
          {steps.map((title, index) => (
            <section
              key={title}
              aria-labelledby={"demo-step-" + index}
              hidden={step !== index}
              className="demo-pane panel panel-pad stack"
            >
              <h2 id={"demo-step-" + index} tabIndex={-1}>
                {title}
              </h2>
              {index === 0 && (
                <>
                  <p>
                    Maximize expected purchases from{" "}
                    {request.audience.toLowerCase()}.
                  </p>
                  <dl className="demo-facts">
                    <div>
                      <dt>Total budget</dt>
                      <dd>{money(request.budget, request.currency, 0)}</dd>
                    </div>
                    <div>
                      <dt>Decision cutoff</dt>
                      <dd>{utc(request.asOf)}</dd>
                    </div>
                    <div>
                      <dt>Campaign dates</dt>
                      <dd>
                        {request.start} to {request.end}
                      </dd>
                    </div>
                  </dl>
                  <DataTable label="Channel spending constraints">
                    <table>
                      <thead>
                        <tr>
                          <th>Eligible channel</th>
                          <th>Minimum spend</th>
                          <th>Maximum spend</th>
                        </tr>
                      </thead>
                      <tbody>
                        {request.rules.map((rule) => (
                          <tr key={rule.channel}>
                            <th scope="row">{demoChannels[rule.channel]}</th>
                            <td>{money(rule.min, request.currency, 0)}</td>
                            <td>
                              {rule.max === null
                                ? "Unbounded"
                                : money(rule.max, request.currency, 0)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </DataTable>
                </>
              )}
              {index === 1 && (
                <>
                  <p className="muted">
                    These synthetic reports supply observed spend and
                    conversions. The cutoff determines which observations the
                    planner may use.
                  </p>
                  <DataTable label="Synthetic evidence selection">
                    <table>
                      <thead>
                        <tr>
                          <th>Source</th>
                          <th>Published (UTC)</th>
                          <th>Observed spend</th>
                          <th>Observed conversions</th>
                          <th>Eligibility</th>
                        </tr>
                      </thead>
                      <tbody>
                        {evidence.map((row) => {
                          const reason = exclusion(row, request);
                          return (
                            <tr key={row.id}>
                              <th scope="row">
                                {demoChannels[row.channel]}
                                <small className="mono">{row.id}</small>
                              </th>
                              <td>{utc(row.availableAt)}</td>
                              <td>
                                {row.spend === null
                                  ? "Unavailable"
                                  : money(row.spend, row.currency, 0)}
                              </td>
                              <td>
                                {row.conversions === null
                                  ? "Unavailable"
                                  : num(row.conversions)}
                              </td>
                              <td>{reason ?? "Eligible"}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </DataTable>
                </>
              )}
              {index === 2 && (
                <>
                  <p className="muted">
                    These timings come from the planner’s execution stream.
                    Select a stage to read its recorded input and output.
                  </p>
                  <div className="trace-list">
                    {stages.map((stage) => {
                      const event = shownTrace.find(
                        (row) => row.stage === stage,
                      );
                      return event ? (
                        <details key={stage}>
                          <summary>
                            {stage} · {event.status}{" "}
                            {event.duration !== null && (
                              <small>{num(event.duration)} ms</small>
                            )}
                          </summary>
                          <pre>{JSON.stringify(event, null, 2)}</pre>
                        </details>
                      ) : (
                        <p className="muted" key={stage}>
                          {stage} · Pending
                        </p>
                      );
                    })}
                  </div>
                </>
              )}
              {index > 2 && !result && !error && (
                <p className="muted">
                  Waiting for the verified plan from the deterministic planner.
                </p>
              )}
              {index === 3 && result && <DemoAllocation result={result} />}
              {index === 4 && result && (
                <>
                  <p>
                    <strong>Original plan verified</strong> ·{" "}
                    {
                      result.evaluation.checks.filter(
                        (check) => check.status === "Passed",
                      ).length
                    }{" "}
                    checks passed.
                  </p>
                  <details>
                    <summary>Inspect original verification checks</summary>
                    <Checks evaluation={result.evaluation} />
                  </details>
                  <DemoIntegrity caseId={caseId} />
                </>
              )}
              {index === 5 && result && (
                <DemoScenario caseId={caseId} result={result} />
              )}
              {index === 6 && result && (
                <DemoTemporal
                  result={result}
                  openTemporalCase={openTemporalCase}
                />
              )}
            </section>
          ))}
          {guided && (
            <div className="demo-pagination">
              <Button
                size="sm"
                variant="outline"
                disabled={step === 0}
                onClick={() => showStep(step - 1)}
              >
                <ArrowLeft size={15} /> Previous
              </Button>
              {step === steps.length - 1 ? (
                <Button size="sm" onClick={() => setGuided(false)}>
                  Finish tour
                </Button>
              ) : (
                <Button size="sm" onClick={() => showStep(step + 1)}>
                  Next <ArrowRight size={15} />
                </Button>
              )}
            </div>
          )}
        </div>
      </main>
      {result && <DemoPrintout result={result} />}
    </>
  );
}
