"use client";
import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { demoEvidence } from "@/lib/demo";
import { Evidence } from "@/lib/model";
import { errText, post } from "@/lib/client";
import { useWorkspace } from "./state";
import { Button } from "@/components/ui/button";
import { useToast } from "./toasts";
import { ErrorBox } from "./common";
export function Importer() {
  const { draft, evidence, setEvidence } = useWorkspace(),
    notify = useToast(),
    input = useRef<HTMLInputElement>(null),
    importing = useRef(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function load(file: File) {
    if (importing.current) return;
    importing.current = true;
    setBusy(true);
    setError("");
    try {
      const ext = file.name.split(".").pop()?.toLowerCase();
      if (ext !== "json" && ext !== "csv")
        throw new Error("Choose a JSON or CSV file");
      if (file.size > 1500000) throw new Error("File exceeds 1.5 MB");
      const x = await post<{ evidence: Evidence[] }>("evidence/validate", {
        format: ext,
        content: await file.text(),
        request: draft,
      });
      setEvidence(x.evidence);
      notify(x.evidence.length + " evidence records imported");
    } catch (e) {
      setError(errText(e));
    } finally {
      importing.current = false;
      setBusy(false);
    }
  }
  return (
    <div>
      <div className="toolbar">
        <select
          aria-label="Evidence dataset"
          disabled={busy}
          value={evidence === demoEvidence ? "demo" : "import"}
          onChange={(e) => {
            if (e.target.value === "demo") setEvidence(demoEvidence);
            else input.current?.click();
          }}
        >
          <option value="demo">Synthetic acquisition ledger</option>
          <option value="import">
            {evidence === demoEvidence
              ? "Choose imported dataset…"
              : "Imported dataset · session only"}
          </option>
        </select>
        <Button
          variant="outline"
          size="sm"
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          <Upload size={14} />
          {busy ? "Validating…" : "Import evidence"}
        </Button>
        <input
          ref={input}
          aria-label="Evidence file"
          className="sr-only"
          tabIndex={-1}
          type="file"
          disabled={busy}
          accept=".json,.csv"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void load(f);
            e.target.value = "";
          }}
        />
      </div>
      <ErrorBox message={error} />
    </div>
  );
}
