"use client";
import { useState } from "react";
import { CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { post, errText } from "@/lib/client";
import { money, num, type Campaign, type Evidence } from "@/lib/model";
import type { TemporalComparison } from "@/lib/scenarios";
import { Heading, Field, DataTable, ErrorBox } from "./common";
import { PlanComparison } from "./comparison";
import { useWorkspace } from "./state";

function laterValue(iso: string) {
  const date = new Date(iso);
  if (!Number.isFinite(date.valueOf())) return "";
  date.setUTCDate(date.getUTCDate() + 7);
  const value = date.toISOString();
  return value.length === 24 ? value.slice(0, 23) : "";
}

export default function TimeMachine() {
  const { history, draft, evidence } = useWorkspace();
  const [source, setSource] = useState("");
  function renderSession() {
    const decision = history.find((row) => row.id === source);
    return (
      <Timeline
        key={source}
        request={decision?.request ?? draft}
        evidence={decision?.evidence ?? evidence}
      />
    );
  }
  return (
    <>
      <Heading
        title="Temporal Time Machine"
        desc="Reconstruct the same campaign across two evidence cutoffs."
      />
      <div className="toolbar">
        <Field label="Campaign and evidence snapshot">
          <select
            value={source}
            onChange={(event) => setSource(event.target.value)}
          >
            <option value="">Current draft and dataset</option>
            {history.map((row) => (
              <option key={row.id} value={row.id}>
                {row.request.name} · {row.id.slice(0, 6)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {renderSession()}
    </>
  );
}

function Timeline({
  request,
  evidence,
}: {
  request: Campaign;
  evidence: Evidence[];
}) {
  const asOf = Date.parse(request.asOf);
  const originalCutoff = Number.isFinite(asOf)
    ? new Date(asOf).toISOString().slice(0, 23)
    : "";
  const [earlier, setEarlier] = useState(originalCutoff);
  const [later, setLater] = useState(laterValue(request.asOf));
  const [comparison, setComparison] = useState<TemporalComparison | null>(null);
  const [filter, setFilter] = useState("all");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const first = comparison?.snapshots[0],
    second = comparison?.snapshots[1];
  const newly = new Set(comparison?.newlyAvailable);
  async function run() {
    setBusy(true);
    setError("");
    setComparison(null);
    try {
      const cutoff = earlier === originalCutoff ? request.asOf : earlier + "Z";
      setComparison(
        await post<TemporalComparison>("campaigns/timeline", {
          request: { ...request, asOf: cutoff },
          evidence,
          cutoffs: [cutoff, later + "Z"],
        }),
      );
    } catch (error) {
      setError(errText(error));
    } finally {
      setBusy(false);
    }
  }
  function date(label: string, value: string, set: (value: string) => void) {
    return (
      <Field label={label}>
        <input
          type="datetime-local"
          step=".001"
          required
          value={value}
          onChange={(event) => {
            set(event.target.value);
            setComparison(null);
          }}
        />
      </Field>
    );
  }
  return (
    <>
      <form
        className="panel panel-pad stack"
        aria-busy={busy}
        onSubmit={(event) => {
          event.preventDefault();
          void run();
        }}
      >
        <p className="muted">
          A decision can use a record only after its report date and
          availability timestamp. Later records stay excluded so a replay cannot
          benefit from information the original decision-maker could not see.
        </p>
        <fieldset disabled={busy} className="form-grid">
          {date("Earlier cutoff (UTC)", earlier, setEarlier)}
          {date("Later cutoff (UTC)", later, setLater)}
        </fieldset>
        <Button disabled={busy}>
          <CalendarClock size={16} />
          {busy ? "Reconstructing…" : "Reconstruct decisions"}
        </Button>
        <ErrorBox message={error} />
      </form>
      {first && second && (
        <>
          <div className="two-col" aria-live="polite">
            {[first, second].map((snapshot, index) => (
              <section className="panel" key={index}>
                <div className="panel-head">
                  <h2>{index ? "Later" : "Earlier"} decision</h2>
                </div>
                <div className="panel-pad stack">
                  <p>
                    {
                      snapshot.evidence.filter((row) => row.reason === null)
                        .length
                    }{" "}
                    included ·{" "}
                    {
                      snapshot.evidence.filter((row) => row.reason !== null)
                        .length
                    }{" "}
                    excluded
                    {index ? " · " + newly.size + " newly available" : ""}
                  </p>
                  {snapshot.result ? (
                    <p>
                      <b>
                        {money(
                          snapshot.result.plan.allocated,
                          request.currency,
                        )}
                      </b>{" "}
                      allocated ·{" "}
                      {request.objective === "Revenue"
                        ? money(snapshot.result.plan.expected, request.currency)
                        : num(snapshot.result.plan.expected)}{" "}
                      projected {request.objective.toLowerCase()} ·{" "}
                      {snapshot.result.evaluation.verified
                        ? "Passed verification"
                        : "Requires review"}
                    </p>
                  ) : (
                    <ErrorBox
                      message={
                        snapshot.error?.message ?? "No decision produced"
                      }
                    />
                  )}
                </div>
              </section>
            ))}
          </div>
          {first.result && second.result ? (
            <PlanComparison
              from={first.result}
              to={second.result}
              label="Changes across cutoffs"
            />
          ) : (
            <p className="notice">
              Allocation and evaluation deltas require two completed plans.
              Evidence remains available for inspection.
            </p>
          )}
          <section className="panel">
            <div className="panel-head">
              <h2>Evidence at each cutoff</h2>
              <select
                aria-label="Filter temporal evidence"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              >
                <option value="all">All records</option>
                <option value="new">Newly available</option>
                <option value="excluded">Excluded at either cutoff</option>
              </select>
            </div>
            <DataTable label="Temporal evidence comparison">
              <table>
                <thead>
                  <tr>
                    <th>Record</th>
                    <th>Availability (UTC or source offset)</th>
                    <th>Earlier decision</th>
                    <th>Later decision</th>
                  </tr>
                </thead>
                <tbody>
                  {first.evidence
                    .map((row, index) => ({
                      row,
                      later: second.evidence[index],
                    }))
                    .filter(
                      ({ row, later }) =>
                        filter === "all" ||
                        (filter === "new"
                          ? newly.has(row.id)
                          : row.reason !== null || later.reason !== null),
                    )
                    .map(({ row, later }) => (
                      <tr key={row.id}>
                        <td>
                          <b>{row.id}</b>
                          <small>{row.channel}</small>
                        </td>
                        <td>{row.availableAt ?? "Unavailable"}</td>
                        <td>{row.reason ?? "Included"}</td>
                        <td>
                          {later.reason ?? "Included"}
                          {newly.has(row.id) && <small>Newly available</small>}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </DataTable>
          </section>
        </>
      )}
    </>
  );
}
