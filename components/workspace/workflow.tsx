"use client";
import { useState } from "react";
import Link from "next/link";
import { Activity, ArrowRight, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { download } from "@/lib/client";
import {
  linkedAssistance,
  summarizeExecution,
  type AICall,
} from "@/lib/execution-observability";
import { stages, type Trace } from "@/lib/model";
import { DataTable, ErrorBox, Heading, Stat } from "./common";
import { useWorkspace } from "./state";
import { stageNames, WorkflowGraph } from "./workflow-graph";

const descriptions = [
  "Receives the campaign budget and decision context.",
  "Validates the typed request and records any linked Gemini interpretation.",
  "Binds the evidence snapshot and reports its dataset fingerprint.",
  "Filters by report and availability timestamp before reasoning.",
  "Applies channel eligibility, pooled rates, integer budgets and effective bounds.",
  "Records the chosen allocation and the reference allocation when available.",
  "Independently recomputes evidence, constraints and outcome checks.",
  "Releases the verified plan and its deterministic decision fingerprint.",
  "Gemini interprets briefs and reviews creative. Creative calls appear in session activity.",
  "Captures the lifecycle and recorded durations of every stage.",
];
const formatTime = (ms: number | null | undefined) =>
  ms === null || ms === undefined
    ? "—"
    : ms.toLocaleString(undefined, { maximumFractionDigits: 3 }) + " ms";
const count = (value: number | null) =>
  value === null ? "—" : value.toLocaleString();
const billed = (usd: number) =>
  usd === 0 ? "$0.00" : usd < 0.000001 ? "< $0.000001" : "$" + usd.toFixed(6);

function Summary({ trace, phase }: { trace: Trace[]; phase: string }) {
  const stats = summarizeExecution(trace);
  const call = linkedAssistance(trace);
  return (
    <section className="panel observatory-summary">
      <div className="panel-head">
        <h2>
          <Activity size={16} />
          Execution overview
        </h2>
        <span className="pill">
          {phase === "running"
            ? "Streaming"
            : phase === "failed" || stats.failedStages
              ? "Failed"
              : stats.completed === stages.length
                ? "Completed"
                : "No execution selected"}
        </span>
      </div>
      <div className="stats observatory-stats">
        <Stat
          label="Total execution duration"
          value={
            stats.duration !== null
              ? formatTime(stats.duration)
              : phase === "running"
                ? "In progress"
                : "—"
          }
        />
        <Stat label="Evidence retrieved" value={count(stats.retrieved)} />
        <Stat label="Passed temporal filter" value={count(stats.timely)} />
        <Stat label="Excluded by cutoff" value={count(stats.excluded)} />
        <Stat label="Cited by allocator" value={count(stats.cited)} />
        <Stat
          label="Failed validation checks"
          value={count(stats.validationFailures)}
        />
        <Stat
          label="Failed stages"
          value={trace.length ? stats.failedStages : "—"}
        />
        <Stat
          label="Linked Gemini requests"
          value={trace.length ? (call ? 1 : 0) : "—"}
        />
      </div>
      {trace[0] && (
        <div className="observatory-run-meta">
          <span>
            Execution <code>{trace[0].executionId}</code>
          </span>
          <span>
            Engine <code>{trace[0].engineVersion}</code>
          </span>
        </div>
      )}
    </section>
  );
}

function Timeline({
  trace,
  selected,
  onSelect,
}: {
  trace: Trace[];
  selected: number;
  onSelect: (value: number) => void;
}) {
  const start = Date.parse(trace[0]?.started ?? "");
  const timeline = stages.map((stage) => {
    const row = trace.find((event) => event.stage === stage);
    const offset =
      row?.offsetMs ??
      (row && Number.isFinite(start)
        ? Math.max(0, Date.parse(row.started) - start)
        : 0);
    const end = row?.elapsedMs ?? offset + (row?.duration ?? 0);
    return { row, offset, end };
  });
  const scale = Math.max(
    1,
    ...timeline.map((item) => Math.max(item.offset, item.end)),
  );
  return (
    <section className="panel observatory-timeline">
      <div className="panel-head">
        <h2>Execution timeline</h2>
        <span className="micro">ELAPSED · MS</span>
      </div>
      <div className="panel-pad">
        {trace.length > 0 && (
          <div className="timeline-axis" aria-hidden="true">
            <span>0 ms</span>
            <span>{formatTime(scale / 2)}</span>
            <span>{formatTime(scale)}</span>
          </div>
        )}
        <ol>
          {timeline.map(({ row, offset, end }, i) => (
            <li key={stages[i]}>
              <button
                type="button"
                aria-pressed={selected === i}
                onClick={() => onSelect(i)}
              >
                <span className="timeline-stage">
                  <span className="micro">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {stageNames[i]}
                </span>
                <span className="timeline-track" aria-hidden="true">
                  {row && row.status !== "Skipped" && (
                    <i
                      data-status={row.status}
                      style={{
                        left: (offset / scale) * 100 + "%",
                        width: ((end - offset) / scale) * 100 + "%",
                      }}
                    />
                  )}
                </span>
                <span className="timeline-duration">
                  {row?.status ?? "Pending"}
                  <small>
                    {row?.duration !== null &&
                    row?.duration !== undefined &&
                    row.status !== "Skipped"
                      ? formatTime(row.duration)
                      : "—"}
                  </small>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Structured({
  title,
  values,
}: {
  title: string;
  values: Record<string, unknown>;
}) {
  return (
    <div className="inspect-section">
      <h4>{title}</h4>
      {Object.keys(values).length ? (
        <dl>
          {Object.entries(values).map(([key, value]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>
                {value === null ? (
                  "—"
                ) : typeof value === "string" ? (
                  value
                ) : (
                  <code>{JSON.stringify(value, null, 2)}</code>
                )}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="muted">No summary recorded.</p>
      )}
    </div>
  );
}

function Inspector({
  trace,
  selected,
  onSelect,
}: {
  trace: Trace[];
  selected: number;
  onSelect: (value: number) => void;
}) {
  const row =
    selected < stages.length
      ? trace.find((event) => event.stage === stages[selected])
      : null;
  const call = selected === 8 ? linkedAssistance(trace) : null;
  const monitor = selected === 9 ? summarizeExecution(trace) : null;
  const data = row ?? call ?? monitor;
  const status =
    row?.status ??
    call?.status ??
    (call
      ? "Completed"
      : monitor
        ? trace.length
          ? "Captured"
          : "Standby"
        : selected === 8
          ? "Optional"
          : "Pending");
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Stage inspection</h2>
        <select
          aria-label="Inspect stage"
          value={selected}
          onChange={(event) => onSelect(Number(event.target.value))}
        >
          {stageNames.map((name, index) => (
            <option key={name} value={index}>
              {name}
            </option>
          ))}
        </select>
      </div>
      <div className="panel-pad stack">
        <div className="line-between">
          <h3>{stageNames[selected]}</h3>
          <span className="pill">{status}</span>
        </div>
        <p className="muted">{descriptions[selected]}</p>
        {row && (
          <>
            <Structured
              title="Timing and validation"
              values={{
                duration:
                  row.status === "Skipped"
                    ? "Skipped"
                    : formatTime(row.duration),
                start: row.status === "Skipped" ? null : row.started,
                end: row.status === "Skipped" ? null : row.finished,
                validation: row.validation,
              }}
            />
            {row.error && <ErrorBox message={row.error} />}
            <Structured title="Input summary" values={row.inputs} />
            <Structured title="Output summary" values={row.outputs} />
            <details className="inspect-section">
              <summary>Evidence references · {row.refs.length}</summary>
              {row.refs.length ? (
                <ul className="evidence-chips">
                  {row.refs.map((ref, index) => (
                    <li key={ref + "-" + index}>{ref}</li>
                  ))}
                </ul>
              ) : (
                <p className="muted">No references recorded for this stage.</p>
              )}
            </details>
          </>
        )}
        {call && <Structured title="Linked Gemini request" values={call} />}
        {selected === 8 && !call && (
          <p className="muted">
            No brief interpretation is linked to this execution. See session
            activity below for completed and failed provider requests.
          </p>
        )}
        {monitor && <Structured title="Monitor counters" values={monitor} />}
        {!data && selected < 8 && (
          <p className="muted">No event has arrived for this stage.</p>
        )}
        {data && (
          <details className="inspect-section">
            <summary>Structured event JSON</summary>
            <pre>{JSON.stringify(data, null, 2)}</pre>
          </details>
        )}
      </div>
    </section>
  );
}

function GeminiActivity({ calls }: { calls: AICall[] }) {
  const reported = (
    field:
      | "inputTokens"
      | "outputTokens"
      | "thinkingTokens"
      | "cachedInputTokens",
  ) => {
    const values = calls
      .map((call) => call[field])
      .filter((value): value is number => typeof value === "number");
    return values.length
      ? values.reduce((sum, value) => sum + value, 0).toLocaleString() +
          " · " +
          values.length +
          "/" +
          calls.length +
          " reported"
      : "—";
  };
  const estimates = calls.flatMap((call) =>
    call.estimate ? [call.estimate.usd] : [],
  );
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Gemini and resource usage</h2>
        <span className="pill">Workspace session</span>
      </div>
      <div className="panel-pad stack">
        <p className="muted">
          Counts include provider attempts recorded by brief interpretation and
          creative analysis. The execution overview counts only interpretation
          linked to the inspected run.
        </p>
        <div className="stats observatory-stats">
          <Stat label="Gemini request attempts" value={calls.length} />
          <Stat label="Input tokens" value={reported("inputTokens")} />
          <Stat label="Output tokens" value={reported("outputTokens")} />
          <Stat label="Thinking tokens" value={reported("thinkingTokens")} />
          <Stat
            label="Provider cached input tokens"
            value={reported("cachedInputTokens")}
          />
          <Stat label="App cache hits" value="Unavailable" />
          <Stat
            label={
              estimates.length && estimates.length !== calls.length
                ? "Partial estimated AI cost"
                : "Estimated AI cost"
            }
            value={
              estimates.length
                ? billed(estimates.reduce((sum, value) => sum + value, 0))
                : "Unavailable"
            }
          />
        </div>
        <p className="muted">
          Estimates require a configured rate and complete, supported token
          usage. Provider cached input tokens are reported separately from
          application cache hits.
        </p>
      </div>
      {calls.length > 0 && (
        <DataTable label="Gemini request activity">
          <table>
            <thead>
              <tr>
                <th>Operation</th>
                <th>Model</th>
                <th>Status</th>
                <th>Started (UTC)</th>
                <th>Duration</th>
                <th>Estimate</th>
              </tr>
            </thead>
            <tbody>
              {[...calls].reverse().map((call, index) => (
                <tr key={call.id ?? index}>
                  <td>{call.operation ?? "Brief interpretation"}</td>
                  <td>{call.model}</td>
                  <td>
                    {call.status ?? "Completed"}
                    {call.error && <small>{call.error}</small>}
                  </td>
                  <td>{call.started}</td>
                  <td>{formatTime(call.duration)}</td>
                  <td>
                    {call.estimate ? (
                      <a href={call.estimate.source}>
                        {billed(call.estimate.usd)} · rate source
                      </a>
                    ) : (
                      "Unavailable"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </DataTable>
      )}
    </section>
  );
}

export default function Workflow() {
  const { trace, history, runStatus, aiCalls } = useWorkspace();
  const [source, setSource] = useState("");
  const [selected, setSelected] = useState(0);
  const archive = history.find((row) => row.id === source);
  const inspected = archive?.trace ?? trace;
  const phase = archive ? "completed" : runStatus.phase;
  return (
    <>
      <Heading
        title="Agent Workflow"
        desc="Execution Observatory for the eight-stage campaign decision pipeline."
        action={
          <Button variant="outline" asChild>
            <Link href="/workspace/studio">
              Campaign Studio <ArrowRight size={15} />
            </Link>
          </Button>
        }
      />
      <div className="toolbar">
        <label>
          Execution{" "}
          <select
            aria-label="Execution to inspect"
            value={archive?.id ?? ""}
            onChange={(event) => setSource(event.target.value)}
          >
            <option value="">Current workspace execution</option>
            {history.map((row) => (
              <option key={row.id} value={row.id}>
                {row.request.name} · {row.id.slice(0, 6)}
              </option>
            ))}
          </select>
        </label>
        <Button
          size="sm"
          variant="outline"
          disabled={!inspected.length}
          onClick={() =>
            download("execution-observatory.json", {
              trace: inspected,
              summary: summarizeExecution(inspected),
            })
          }
        >
          <Download size={15} />
          Export trace
        </Button>
      </div>
      {!archive && runStatus.error && <ErrorBox message={runStatus.error} />}
      <Summary trace={inspected} phase={phase} />
      <WorkflowGraph
        trace={inspected}
        assistance={linkedAssistance(inspected)}
        selected={selected}
        onSelect={setSelected}
        phase={phase}
      />
      <div className="observatory-detail-grid">
        <Timeline
          trace={inspected}
          selected={selected}
          onSelect={setSelected}
        />
        <Inspector
          trace={inspected}
          selected={selected}
          onSelect={setSelected}
        />
      </div>
      <GeminiActivity calls={aiCalls} />
    </>
  );
}
