"use client";
import { useEffect, useState } from "react";
import { useWorkspace } from "./state";
import { Heading, Field } from "./common";
import { Button } from "@/components/ui/button";
export default function Settings() {
  const { prefs, configure, remove } = useWorkspace(),
    [status, setStatus] = useState("Checking…");
  useEffect(() => {
    fetch("/api/workspace/status")
      .then((r) => {
        if (!r.ok) throw new Error("Status unavailable");
        return r.json();
      })
      .then((x) =>
        setStatus(x.geminiConfigured ? "Configured on server" : "Unconfigured"),
      )
      .catch(() => setStatus("Status unavailable"));
  }, []);
  return (
    <>
      <Heading
        title="Settings"
        desc="Manage preferences, integration status and local decision history."
      />
      <section className="panel">
        <div className="panel-head">
          <h2>Application preferences</h2>
        </div>
        <div className="panel-pad form-grid">
          <Field label="Theme">
            <select
              value={prefs.theme}
              onChange={(e) =>
                configure({ theme: e.target.value as typeof prefs.theme })
              }
            >
              {["light", "dark", "system"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
          <Field label="Default currency for new sessions">
            <select
              value={prefs.currency}
              onChange={(e) =>
                configure({ currency: e.target.value as typeof prefs.currency })
              }
            >
              {["USD", "EUR", "GBP", "INR"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
        </div>
      </section>
      <section className="panel">
        <div className="panel-head">
          <h2>Gemini integration</h2>
          <span className="pill">{status}</span>
        </div>
        <p className="panel-pad muted">
          Configure GEMINI_API_KEY in your server environment to enable brief
          interpretation and creative analysis. Structured campaign execution
          works independently.
        </p>
      </section>
      <section className="panel">
        <div className="panel-head">
          <h2>Execution preferences & history</h2>
        </div>
        <div className="panel-pad stack">
          <label className="inline-label">
            <input
              type="checkbox"
              checked={prefs.save}
              onChange={(e) => configure({ save: e.target.checked })}
            />
            Save synthetic-ledger campaigns on this device
          </label>
          <p className="muted">
            Device history is opt-in. Saved campaigns can include names, budgets
            and audience notes. Anyone using this browser profile can read them.
            Imported evidence and its decisions stay in the current session.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (confirm("Clear all campaign history on this device?"))
                remove();
            }}
          >
            Clear campaign history
          </Button>
        </div>
      </section>
    </>
  );
}
