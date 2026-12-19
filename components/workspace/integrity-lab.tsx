"use client";
import { useState } from "react";
import { FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { post, errText } from "@/lib/client";
import { labCases, makeTrial, type LabCase } from "@/lib/integrity-lab";
import { demoRequest, demoEvidence } from "@/lib/demo";
import type { Evaluation, Result } from "@/lib/model";
import { Heading, ErrorBox, Field } from "./common";
import { Checks } from "./result";
import { useWorkspace } from "./state";

export default function IntegrityLab() {
  const { history, active } = useWorkspace();
  const [selection, setSelection] = useState(active?.id ?? "");
  const [demo, setDemo] = useState<Result | null>(null);
  const [kind, setKind] = useState<LabCase>("budget");
  const [report, setReport] = useState<{
    original: Evaluation;
    trial: Evaluation;
    description: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const original =
    selection === "demo" ? demo : history.find((row) => row.id === selection);
  async function run() {
    setBusy(true);
    setError("");
    setReport(null);
    try {
      const source =
        original ??
        (await post<Result>("campaigns/run", {
          request: demoRequest,
          evidence: demoEvidence,
        }));
      if (!original) {
        setDemo(source);
        setSelection("demo");
      }
      const { input, description } = makeTrial(source, kind);
      setReport({
        description,
        original: source.evaluation,
        trial: await post<Evaluation>("evaluate", input),
      });
    } catch (error) {
      setError(errText(error));
    } finally {
      setBusy(false);
    }
  }
  const failed = report?.trial.checks.filter(
    (check) =>
      check.status === "Failed" || check.status === "Insufficient evidence",
  );
  return (
    <>
      <Heading
        title="Decision Integrity Lab"
        desc="Change a temporary copy and see which independent checks catch the edit."
      />
      <form
        className="panel panel-pad stack"
        aria-busy={busy}
        onSubmit={(event) => {
          event.preventDefault();
          void run();
        }}
      >
        <fieldset disabled={busy} className="form-grid">
          <Field label="Original decision">
            <select
              value={selection || "demo"}
              onChange={(event) => {
                setSelection(event.target.value);
                setReport(null);
                setError("");
              }}
            >
              <option value="demo">Synthetic demonstration</option>
              {history.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.request.name} · {item.id.slice(0, 6)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Trial modification">
            <select
              value={kind}
              onChange={(event) => {
                setKind(event.target.value as LabCase);
                setReport(null);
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
        </fieldset>
        <p className="muted">
          {labCases.find((item) => item.id === kind)?.description} Trial changes
          stay in this session and leave the original plan and history intact.
        </p>
        <Button disabled={busy}>
          <FlaskConical size={16} />
          {busy ? "Evaluating copy…" : "Evaluate modified copy"}
        </Button>
        <ErrorBox message={error} />
      </form>
      {report && (
        <section className="panel">
          <div className="panel-head">
            <h2>Integrity trial results</h2>
            <span className="pill" role="status">
              {report.trial.verified ? "Trial verified" : "Trial rejected"}
            </span>
          </div>
          <div className="panel-pad stack">
            <p>{report.description}</p>
            <p>
              Original ·{" "}
              {report.original.verified ? "Verified" : "Requires review"}.
              Modified copy · {failed?.length} failed or insufficient checks.
            </p>
          </div>
          {failed?.length ? (
            <Checks evaluation={{ verified: false, checks: failed }} />
          ) : (
            <p className="panel-pad muted">No failed checks were reported.</p>
          )}
          <details className="panel-pad">
            <summary>All checks on the copy</summary>
            <Checks evaluation={report.trial} />
          </details>
        </section>
      )}
    </>
  );
}
