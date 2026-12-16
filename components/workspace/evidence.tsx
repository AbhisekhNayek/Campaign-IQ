"use client";
import { useEffect, useRef, useState } from "react";
import { Download, ScanEye, X } from "lucide-react";
import { Evidence, money } from "@/lib/model";
import { browserFingerprint } from "@/lib/fingerprint";
import { reviewEvidence } from "@/lib/engine";
import { demoEvidence } from "@/lib/demo";
import { download, errText, post } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Importer } from "./importer";
import { AICall, useWorkspace } from "./state";
import { Heading, Field, ErrorBox, DataTable } from "./common";
function Creative() {
  const [call, setCall] = useState<AICall | null>(null),
    [text, setText] = useState(""),
    [file, setFile] = useState<File | null>(null),
    [answer, setAnswer] = useState<string[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function analyze() {
    setError("");
    setAnswer([]);
    setCall(null);
    setBusy(true);
    try {
      let image;
      if (file) {
        if (file.size > 1000000) throw new Error("Choose an image under 1 MB");
        const data = await new Promise<string>((resolve, reject) => {
          const f = new FileReader();
          f.onload = () => resolve(String(f.result).split(",")[1]);
          f.onerror = () => reject(new Error("Image could not be read"));
          f.readAsDataURL(file);
        });
        image = { mime: file.type, data };
      }
      const x = await post<{
        result: { observations: string[]; limitations: string[] };
        call: AICall;
      }>("ai/analyze-creative", { text, image });
      setCall(x.call);
      setAnswer([...x.result.observations, ...x.result.limitations]);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="panel panel-pad">
      <summary>Creative and A/B analysis</summary>
      <div className="stack">
        <Field label="Creative brief or experiment observations">
          <textarea
            rows={3}
            maxLength={4000}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </Field>
        <Field label="Optional image · PNG or JPEG, up to 1 MB">
          <input
            type="file"
            accept="image/png,image/jpeg"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </Field>
        <Button disabled={busy || (!text && !file)} onClick={analyze}>
          {busy ? "Analyzing…" : "Analyze with Gemini"}
        </Button>
        <ErrorBox message={error} />
        {call && (
          <small>
            {call.model} · {call.duration} ms · {call.inputTokens ?? "unknown"}{" "}
            input tokens · {call.outputTokens ?? "unknown"} output tokens
          </small>
        )}
        {answer.map((s, i) => (
          <p key={i}>{s}</p>
        ))}
      </div>
    </details>
  );
}
export default function Explorer() {
  const { evidence, draft, setDraft } = useWorkspace(),
    [q, setQ] = useState(""),
    [filter, setFilter] = useState("All records"),
    [fp, setFp] = useState(""),
    [selected, setSelected] = useState<Evidence | null>(null),
    dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    let live = true;
    setFp("");
    browserFingerprint(evidence)
      .then((hash) => {
        if (live) setFp(hash);
      })
      .catch(() => {
        if (live) setFp("Unavailable");
      });
    return () => {
      live = false;
    };
  }, [evidence]);
  const reasons = new Map(
    reviewEvidence(draft, evidence).map((row) => [row.id, row.reason]),
  );
  const reason = (e: Evidence) => reasons.get(e.id) ?? null;
  const list = evidence.filter(
    (e) =>
      (e.id + " " + e.source + " " + e.channel + " " + e.kind)
        .toLowerCase()
        .includes(q.toLowerCase()) &&
      (filter === "All records" || (filter === "Eligible") === !reason(e)),
  );
  return (
    <>
      <Heading
        title="Evidence Explorer"
        desc="Inspect sources, verify provenance and review eligibility at the decision cutoff."
      />
      <section className="panel">
        <div className="panel-head">
          <h2>Evidence library</h2>
          <span className="pill">{evidence.length} records</span>
        </div>
        <div className="panel-pad stack">
          <Importer />
          <div className="fingerprint">
            <b>SHA-256</b> {fp || "Computing…"}
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => download("synthetic-evidence.json", demoEvidence)}
          >
            <Download size={14} />
            Download sample JSON
          </Button>
        </div>
      </section>
      <div className="toolbar">
        <input
          aria-label="Search evidence"
          placeholder="Search sources, channels or IDs…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select
          aria-label="Eligibility filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          {["All records", "Eligible", "Excluded"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <label>
          Decision cutoff (UTC){" "}
          <input
            type="datetime-local"
            step="1"
            value={
              draft.asOf ? new Date(draft.asOf).toISOString().slice(0, 19) : ""
            }
            onChange={(e) => {
              if (e.target.value)
                setDraft((r) => ({
                  ...r,
                  asOf: new Date(e.target.value + "Z").toISOString(),
                }));
            }}
          />
        </label>
      </div>
      <section className="panel">
        <DataTable label="Evidence records">
          <table>
            <thead>
              <tr>
                <th>Source</th>
                <th>Type</th>
                <th>Report date</th>
                <th>Available at</th>
                <th>Eligibility</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {list.map((e) => (
                <tr key={e.id}>
                  <td>
                    {e.source}
                    <small>
                      {e.id} · {e.channel}
                    </small>
                  </td>
                  <td>{e.kind}</td>
                  <td>{e.reportDate}</td>
                  <td>{e.availableAt ?? "Missing"}</td>
                  <td>{reason(e) ?? "Eligible"}</td>
                  <td>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={"Inspect " + e.id}
                      onClick={() => {
                        setSelected(e);
                        dialog.current?.showModal();
                      }}
                    >
                      <ScanEye size={16} />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </DataTable>
        {!list.length && (
          <p className="panel-pad muted">
            No records match the current filters.
          </p>
        )}
      </section>
      <Creative />
      <dialog ref={dialog} className="drawer" onClose={() => setSelected(null)}>
        <div className="panel-head">
          <h2>Evidence detail</h2>
          <button
            aria-label="Close details"
            className="icon-btn"
            onClick={() => dialog.current?.close()}
          >
            <X size={18} />
          </button>
        </div>
        {selected && (
          <div className="panel-pad">
            <span className="micro">{selected.id}</span>
            <h2>{selected.source}</h2>
            <p>{selected.provenance}</p>
            <p className="notice">
              {reason(selected) ?? "Eligible for this decision"}
            </p>
            <dl>
              {Object.entries(selected).map(([k, v]) => (
                <div className="stage-line" key={k}>
                  <dt>{k}</dt>
                  <dd>
                    {v === null ? (
                      "Missing"
                    ) : k === "spend" || k === "revenue" ? (
                      money(Number(v), selected.currency)
                    ) : typeof v === "object" ? (
                      <pre>{JSON.stringify(v, null, 2)}</pre>
                    ) : (
                      String(v)
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </dialog>
    </>
  );
}
