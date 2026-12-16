"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Database, Play, Settings2, Sparkles } from "lucide-react";
import { z } from "zod";
import { interpretation } from "@/lib/ai-schema";
import { requestSchema, Result, Trace } from "@/lib/model";
import { demoEvidence } from "@/lib/demo";
import { errText, post } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { AICall, useWorkspace } from "./state";
import { Heading, ErrorBox, Field } from "./common";
import { CampaignForm } from "./form";
import { Importer } from "./importer";
import { useToast } from "./toasts";
import { Results } from "./result";
export default function Studio() {
  const { draft, setDraft, evidence, active, save, trace, setTrace } =
      useWorkspace(),
    notify = useToast(),
    [mode, setMode] = useState("Structured"),
    [text, setText] = useState(""),
    [notes, setNotes] = useState(""),
    [interpretationCall, setInterpretationCall] = useState<AICall | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(""),
    [show, setShow] = useState(!!active && active.request.name === draft.name);
  async function interpret() {
    setBusy("understand");
    setError("");
    try {
      const x = await post<{
        result: z.infer<typeof interpretation>;
        call: AICall;
      }>("ai/understand", { text });
      const { notes, ...fields } = x.result;
      setDraft((r) => ({ ...r, ...fields }));

      setInterpretationCall(x.call);
      setNotes(
        notes +
          " Review all fields, including retained configuration defaults.",
      );
      setMode("Structured");
      notify("Brief interpreted. Review the campaign fields.");
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy("");
    }
  }
  async function run() {
    setError("");
    setBusy("run");
    setShow(false);
    setTrace([]);
    try {
      const v = requestSchema.safeParse(draft);
      if (!v.success)
        throw new Error(
          v.error.issues
            .map((i) => i.path.join(".") + " " + i.message)
            .join(" / "),
        );
      const res = await fetch("/api/campaigns/run", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/x-ndjson",
        },
        body: JSON.stringify({ request: draft, evidence }),
      });
      if (!res.ok) throw new Error((await res.json()).error.message);
      const reader = res.body!.getReader(),
        decoder = new TextDecoder();
      let buffer = "",
        complete = false;
      for (;;) {
        const { value, done } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines.filter(Boolean)) {
          const e = JSON.parse(line) as {
            type: string;
            trace: Trace;
            result: Result;
            error: { message: string };
          };
          if (e.type === "stage")
            setTrace((prev) => [
              ...prev.filter((t) => t.stage !== e.trace.stage),
              e.trace,
            ]);
          if (e.type === "error") throw new Error(e.error.message);
          if (e.type === "result") {
            const completed = e.result;
            if (interpretationCall) {
              completed.trace = completed.trace.map((stage) =>
                stage.stage === "Request understanding"
                  ? {
                      ...stage,
                      inputs: {
                        ...stage.inputs,
                        assistance: "Reviewed Gemini draft",
                      },
                      outputs: {
                        ...stage.outputs,
                        geminiCall: interpretationCall,
                      },
                    }
                  : stage,
              );
            }
            save(completed);
            notify(
              completed.evaluation.verified
                ? "Campaign plan verified"
                : "Campaign plan requires review",
            );
            setShow(true);
            complete = true;
          }
        }
        if (done) break;
      }
      if (!complete)
        throw new Error("Execution stream ended before a plan arrived.");
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy("");
    }
  }
  return (
    <>
      <Heading
        title="Campaign Studio"
        desc="Configure a decision, select its evidence and run the allocation engine."
      />
      <div className="studio-grid">
        <form
          className="panel"
          onSubmit={(e) => {
            e.preventDefault();
            void run();
          }}
        >
          <div className="panel-head">
            <h2>
              <Settings2 size={18} /> Campaign configuration
            </h2>
          </div>
          <div className="panel-pad">
            <div className="seg">
              {["Structured", "Natural language"].map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={mode === m}
                  onClick={() => {
                    setMode(m);
                    setError("");
                  }}
                >
                  {m}
                </button>
              ))}
            </div>
            {mode === "Natural language" ? (
              <div className="stack">
                <Field label="Marketing brief">
                  <textarea
                    rows={6}
                    maxLength={4000}
                    placeholder="Describe your budget, objective, audience and spending limits…"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                  />
                </Field>
                <Button
                  type="button"
                  disabled={!!busy || !text.trim()}
                  onClick={interpret}
                >
                  <Sparkles size={15} />
                  {busy ? "Interpreting…" : "Interpret brief"}
                </Button>
                <p className="muted">
                  Gemini drafts editable fields. Review the structured
                  configuration before running the engine.
                </p>
              </div>
            ) : (
              <>
                {notes && <p className="notice">{notes}</p>}
                <CampaignForm value={draft} onChange={setDraft} />
                <div className="actions run-btn">
                  <Button disabled={!!busy}>
                    <Play size={15} />
                    {busy === "run" ? "Running engine…" : "Run campaign"}
                  </Button>
                  {show && active && (
                    <Button variant="outline" asChild>
                      <a href="#campaign-result">
                        View campaign plan <ArrowRight size={15} />
                      </a>
                    </Button>
                  )}
                </div>
              </>
            )}
            <ErrorBox message={error} />
          </div>
        </form>
        <aside className="stack">
          <section className="panel">
            <div className="panel-head">
              <h2>
                <Database size={17} /> Evidence dataset
              </h2>
            </div>
            <div className="panel-pad stack">
              <Importer />
              <span className="muted">
                {evidence.length} records ·{" "}
                {evidence === demoEvidence
                  ? "Synthetic demonstration"
                  : "Session dataset"}
              </span>
              <Link className="text-link" href="/workspace/evidence">
                Inspect evidence <ArrowRight size={14} />
              </Link>
            </div>
          </section>
          <section className="panel">
            <div className="panel-head">
              <h2>Execution activity</h2>
            </div>
            <div className="panel-pad" aria-live="polite">
              {trace.length ? (
                trace.map((t) => (
                  <div className="stage-line" key={t.stage}>
                    <span>{t.stage}</span>
                    <small>{t.status}</small>
                  </div>
                ))
              ) : (
                <p className="muted">
                  Run a campaign to see stage status and elapsed time.
                </p>
              )}
            </div>
          </section>
        </aside>
      </div>
      {show && active && <Results r={active} />}
    </>
  );
}
