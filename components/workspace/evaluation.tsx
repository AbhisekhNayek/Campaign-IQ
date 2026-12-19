"use client";
import { useState } from "react";
import Link from "next/link";
import { Download, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Evaluation } from "@/lib/model";
import { download, errText, post } from "@/lib/client";
import { useToast } from "./toasts";
import { useWorkspace } from "./state";
import { Empty, ErrorBox, Heading, Stat } from "./common";
import { Checks } from "./result";
export default function Evaluator() {
  const notify = useToast();
  const { history, active } = useWorkspace(),
    [id, setId] = useState(active?.id ?? ""),
    [fresh, setFresh] = useState<{ id: string; report: Evaluation } | null>(
      null,
    ),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const r = history.find((x) => x.id === id) ?? history[0],
    ev = fresh && fresh.id === r?.id ? fresh.report : r?.evaluation;
  return (
    <>
      <Heading
        title="Independent Evaluator"
        desc="Inspect independent checks for evidence, temporal eligibility, metrics and allocation."
        action={
          <Button variant="outline" asChild>
            <Link href="/workspace/integrity-lab">Open Integrity Lab</Link>
          </Button>
        }
      />
      {!r || !ev ? (
        <section className="panel">
          <Empty
            title="No decisions to verify"
            desc="Run a campaign to inspect expected and actual values for each verification check."
          />
        </section>
      ) : (
        <>
          <div className="toolbar">
            <select
              aria-label="Campaign to evaluate"
              value={r.id}
              onChange={(e) => {
                setId(e.target.value);
                setFresh(null);
              }}
            >
              {history.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.request.name} · {x.id.slice(0, 6)}
                </option>
              ))}
            </select>
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError("");
                try {
                  setFresh({
                    id: r.id,
                    report: await post<Evaluation>("evaluate", {
                      request: r.request,
                      evidence: r.evidence,
                      plan: r.plan,
                    }),
                  });
                  notify("Independent evaluation completed");
                } catch (e) {
                  setError(errText(e));
                } finally {
                  setBusy(false);
                }
              }}
            >
              <RotateCcw size={14} />
              Re-evaluate
            </Button>
            <Button
              size="sm"
              onClick={() =>
                download("verification-report.json", {
                  executionId: r.id,
                  fingerprint: r.fingerprint,
                  ...ev,
                })
              }
            >
              <Download size={14} />
              Export report
            </Button>
          </div>
          <ErrorBox message={error} />
          <div className="stats five">
            {(
              [
                "Passed",
                "Failed",
                "Warning",
                "Skipped",
                "Insufficient evidence",
              ] as const
            ).map((s) => (
              <Stat
                key={s}
                label={s}
                value={ev.checks.filter((c) => c.status === s).length}
              />
            ))}
          </div>
          <section className="panel">
            <div className="panel-head">
              <h2>Verification report</h2>
              <span className="pill">
                {ev.verified ? "Verified" : "Requires review"}
              </span>
            </div>
            <Checks evaluation={ev} />
          </section>
        </>
      )}
    </>
  );
}
