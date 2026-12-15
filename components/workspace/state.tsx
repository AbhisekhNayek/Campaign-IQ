"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  Dispatch,
  SetStateAction,
  ReactNode,
} from "react";
import { z } from "zod";
import {
  Campaign,
  Result,
  Evidence,
  Trace,
  currency,
  planSchema,
  requestSchema,
  stages,
} from "@/lib/model";
import { demoEvidence, demoRequest } from "@/lib/demo";
import { evaluate } from "@/lib/evaluator";
const prefsSchema = z.object({
  theme: z.enum(["light", "dark", "system"]),
  currency,
  save: z.boolean(),
});
type Prefs = z.infer<typeof prefsSchema>;
const defaults: Prefs = { theme: "light", currency: "USD", save: true };
const histKey = "ciq.history.v1",
  prefsKey = "ciq.preferences.v1";
const stored = z.object({
  id: z.string(),
  created: z.string().datetime(),
  engineVersion: z.literal("1.0.0"),
  fingerprint: z.string().length(64),
  request: requestSchema,
  plan: planSchema,
  alternative: planSchema.nullable(),
  trace: z.array(
    z.object({
      executionId: z.string(),
      stage: z.enum(stages),
      status: z.enum(["Running", "Completed", "Failed", "Skipped"]),
      started: z.string(),
      finished: z.string().nullable(),
      duration: z.number().nullable(),
      inputs: z.record(z.unknown()),
      outputs: z.record(z.unknown()),
      refs: z.array(z.string()),
      validation: z.string(),
      error: z.string().nullable(),
      engineVersion: z.string(),
      fingerprint: z.string(),
    }),
  ),
});
type Setter<T> = Dispatch<SetStateAction<T>>;
export type AICall = {
  model: string;
  started: string;
  duration: number;
  inputTokens: number | null;
  outputTokens: number | null;
};
type State = {
  ready: boolean;
  history: Result[];
  active: Result | null;
  open: (r: Result) => void;
  save: (r: Result) => void;
  remove: (id?: string) => void;
  prefs: Prefs;
  configure: (v: Partial<Prefs>) => void;
  evidence: Evidence[];
  setEvidence: Setter<Evidence[]>;
  draft: Campaign;
  setDraft: Setter<Campaign>;
  trace: Trace[];
  setTrace: Setter<Trace[]>;
  notice: string;
  aiCall: AICall | null;
  setAiCall: Setter<AICall | null>;
};
const C = createContext<State | null>(null);
export function Provider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false),
    [history, setHistory] = useState<Result[]>([]),
    [active, setActive] = useState<Result | null>(null),
    [prefs, setPrefs] = useState(defaults),
    [evidence, setEvidence] = useState(demoEvidence),
    [draft, setDraft] = useState(demoRequest),
    [trace, setTrace] = useState<Trace[]>([]),
    [notice, setNotice] = useState(""),
    [aiCall, setAiCall] = useState<AICall | null>(null);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(prefsKey);
      if (raw) {
        const p = prefsSchema.parse(JSON.parse(raw));
        setPrefs(p);
        setDraft((r) => ({ ...r, currency: p.currency }));
      }
      const data = JSON.parse(localStorage.getItem(histKey) || "[]");
      const records = z
        .array(stored)
        .parse(data)
        .map((v) => ({
          ...v,
          evidence: demoEvidence,
          evaluation: evaluate(v.request, demoEvidence, v.plan),
        }));
      setHistory(records);
      setActive(records[0] ?? null);
      setTrace(records[0]?.trace ?? []);
    } catch {
      setNotice(
        "Saved workspace data could not be loaded. Your current session is available.",
      );
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    const query = matchMedia("(prefers-color-scheme: dark)");
    const apply = () =>
      document.documentElement.classList.toggle(
        "dark",
        prefs.theme === "dark" || (prefs.theme === "system" && query.matches),
      );
    apply();
    query.addEventListener("change", apply);
    try {
      localStorage.setItem(prefsKey, JSON.stringify(prefs));
    } catch {
      setNotice("Preferences are available for this session only.");
    }
    return () => query.removeEventListener("change", apply);
  }, [prefs, ready]);
  function updateDevice(
    update: (list: z.infer<typeof stored>[]) => z.infer<typeof stored>[],
  ) {
    try {
      const list = z
        .array(stored)
        .parse(JSON.parse(localStorage.getItem(histKey) || "[]"));
      localStorage.setItem(histKey, JSON.stringify(update(list)));
    } catch {
      setNotice(
        "Device storage could not be updated. Export your campaign to keep a copy.",
      );
    }
  }
  function open(r: Result) {
    setActive(r);
    setTrace(r.trace);
    setDraft(r.request);
    setEvidence(r.evidence);
  }
  function save(r: Result) {
    const entry = {
      ...r,
      evidence:
        evidence === demoEvidence &&
        JSON.stringify(r.evidence.map((e) => e.id)) ===
          JSON.stringify(demoEvidence.map((e) => e.id))
          ? demoEvidence
          : r.evidence,
    };
    const next = [entry, ...history];
    setHistory(next);
    setActive(entry);
    setTrace(entry.trace);
    if (prefs.save && entry.evidence === demoEvidence)
      updateDevice((list) => [stored.parse(entry), ...list]);
  }
  function remove(id?: string) {
    const next = id ? history.filter((r) => r.id !== id) : [];
    setHistory(next);
    if (!id || active?.id === id) {
      setActive(next[0] ?? null);
      setTrace(next[0]?.trace ?? []);
    }
    updateDevice((list) => (id ? list.filter((r) => r.id !== id) : []));
  }
  return (
    <C.Provider
      value={{
        ready,
        history,
        active,
        open,
        save,
        remove,
        prefs,
        configure: (v) => setPrefs((p) => ({ ...p, ...v })),
        evidence,
        setEvidence,
        draft,
        setDraft,
        trace,
        setTrace,
        notice,
        aiCall,
        setAiCall,
      }}
    >
      {children}
    </C.Provider>
  );
}
export function useWorkspace() {
  const value = useContext(C);
  if (!value) throw new Error("Workspace provider missing");
  return value;
}
