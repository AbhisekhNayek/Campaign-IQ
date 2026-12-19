"use client";
import { useState } from "react";
import { Fingerprint, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { post, errText } from "@/lib/client";
import type { Result } from "@/lib/model";
import type { compareReplay } from "@/lib/decision-fingerprint";
import { ErrorBox } from "./common";

export function DecisionFingerprint({ result }: { result: Result }) {
  const fingerprint = result.reproducibility;
  const [replay, setReplay] = useState<ReturnType<typeof compareReplay> | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run() {
    setBusy(true);
    setError("");
    setReplay(null);
    try {
      setReplay(
        await post<ReturnType<typeof compareReplay>>("campaigns/replay", {
          request: result.request,
          evidence: result.evidence,
          baseline: fingerprint,
          originalOutput: {
            plan: result.plan,
            alternative: result.alternative,
          },
        }),
      );
    } catch (error) {
      setError(errText(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="stack" aria-busy={busy}>
      <h3 className="line-between">
        <span>
          <Fingerprint size={17} className="inline-block" /> Decision
          fingerprint
        </span>
      </h3>
      {!fingerprint ? (
        <p className="muted">
          This decision predates reproducibility metadata. Run it again in
          Campaign Studio to create a replay baseline.
        </p>
      ) : (
        <>
          <p className="muted">
            Replay reruns the engine and verifier against the original request
            and evidence snapshot. Execution timestamps and AI commentary are
            excluded from the comparison.
          </p>
          <dl className="digest-list">
            <div>
              <dt>Decision (SHA-256)</dt>
              <dd>{fingerprint.decision}</dd>
            </div>
            <div>
              <dt>Normalized inputs</dt>
              <dd>{fingerprint.inputs}</dd>
            </div>
            <div>
              <dt>Evidence dataset</dt>
              <dd>{fingerprint.evidence}</dd>
            </div>
            <div>
              <dt>Deterministic output</dt>
              <dd>{fingerprint.output}</dd>
            </div>
            <div>
              <dt>Engine and configuration</dt>
              <dd>
                {fingerprint.engineVersion} · {fingerprint.configuration.model}{" "}
                · {fingerprint.configuration.funding} · extrapolation{" "}
                {fingerprint.configuration.extrapolation ? "allowed" : "capped"}
              </dd>
            </div>
          </dl>
          <Button variant="outline" disabled={busy} onClick={run}>
            <RotateCcw size={15} />
            {busy ? "Replaying…" : "Replay decision"}
          </Button>
        </>
      )}
      <ErrorBox message={error} />
      {replay && (
        <div className="notice" role="status">
          <strong>
            {replay.matched
              ? "Deterministic replay matched"
              : "Deterministic replay differs"}
          </strong>
          <ul>
            {Object.entries(replay.checks).map(([key, value]) => (
              <li key={key}>
                {key} · {value ? "Match" : "Different"}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
