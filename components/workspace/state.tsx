"use client";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  Dispatch,
  SetStateAction,
  ReactNode,
} from "react";
import { z } from "zod";
import { Campaign, Result, Evidence, Trace, currency } from "@/lib/model";
import { demoEvidence, demoRequest } from "@/lib/demo";
import type { AICall, RunStatus } from "@/lib/execution-observability";
export type { AICall } from "@/lib/execution-observability";
import { historyEntries, restoreHistory, storedCampaign } from "@/lib/history";
import { canonicalEvidence } from "@/lib/fingerprint";
const prefsSchema = z.object({
  theme: z.enum(["light", "dark", "system"]),
  currency,
  save: z.boolean(),
  historyConsent: z.literal(true).optional(),
});
type Prefs = z.infer<typeof prefsSchema>;
const defaults: Prefs = { theme: "light", currency: "USD", save: false };
const syntheticSnapshot = canonicalEvidence(demoEvidence);
const histKey = "ciq.history.v1",
  prefsKey = "ciq.preferences.v1";
type Setter<T> = Dispatch<SetStateAction<T>>;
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
  runStatus: RunStatus;
  setRunStatus: Setter<RunStatus>;
  startRun: () => boolean;
  endRun: () => void;
  aiCalls: AICall[];
  recordAiCall: (call: AICall) => void;
  draftAssistance: AICall | null;
  setDraftAssistance: Setter<AICall | null>;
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
    [notice, setNotice] = useState("");
  const [runStatus, setRunStatus] = useState<RunStatus>({ phase: "idle" });
  const activeRun = useRef(false);
  const [aiCalls, setAiCalls] = useState<AICall[]>([]);
  const [draftAssistance, setDraftAssistance] = useState<AICall | null>(null);
  function recordAiCall(call: AICall) {
    setAiCalls((previous) =>
      call.id && previous.some((row) => row.id === call.id)
        ? previous
        : [...previous, call],
    );
  }
  useEffect(() => {
    try {
      const raw = localStorage.getItem(prefsKey);
      if (raw) {
        const p = prefsSchema.parse(JSON.parse(raw));
        setPrefs({ ...p, save: p.save && p.historyConsent === true });
        setDraft((r) => ({ ...r, currency: p.currency }));
      }
    } catch {
      setNotice("Saved preferences could not be loaded.");
    }
    let live = true;
    async function hydrate() {
      try {
        const { records, skipped } = await restoreHistory(
          localStorage.getItem(histKey),
        );
        if (!live) return;
        setHistory(records);
        setActive(records[0] ?? null);
        setTrace(records[0]?.trace ?? []);
        if (skipped)
          setNotice(
            skipped +
              " saved decision(s) could not be matched to an intact record and evidence snapshot.",
          );
      } catch {
        if (live)
          setNotice(
            "Saved workspace data could not be loaded. Your current session is available.",
          );
      } finally {
        if (live) setReady(true);
      }
    }
    void hydrate();
    return () => {
      live = false;
    };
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
  function updateDevice(update: (list: unknown[]) => unknown[]) {
    try {
      const list = historyEntries(localStorage.getItem(histKey));
      localStorage.setItem(histKey, JSON.stringify(update(list)));
    } catch {
      setNotice(
        "Device storage could not be updated. Export your campaign to keep a copy.",
      );
    }
  }
  function open(r: Result) {
    setActive(r);
    if (runStatus.phase !== "running") {
      setTrace(r.trace);
      setRunStatus({ phase: "completed" });
    }
    setDraftAssistance(null);
    setDraft(r.request);
    setEvidence(r.evidence);
  }
  function save(r: Result) {
    const entry = {
      ...r,
      evidence:
        evidence === demoEvidence &&
        canonicalEvidence(r.evidence) === syntheticSnapshot
          ? demoEvidence
          : r.evidence,
    };
    setHistory((previous) => [
      entry,
      ...previous.filter((x) => x.id !== entry.id),
    ]);
    setActive(entry);
    setTrace(entry.trace);
    if (prefs.save && entry.evidence === demoEvidence)
      updateDevice((list) => [storedCampaign.parse(entry), ...list]);
  }
  function remove(id?: string) {
    const next = id ? history.filter((r) => r.id !== id) : [];
    setHistory(next);
    if (!id || active?.id === id) {
      setActive(next[0] ?? null);
      if (runStatus.phase !== "running") {
        setTrace(next[0]?.trace ?? []);
        setRunStatus({ phase: "idle" });
      }
    }
    if (id) {
      updateDevice((list) =>
        list.filter(
          (r) =>
            !(typeof r === "object" && r !== null && "id" in r && r.id === id),
        ),
      );
    } else {
      try {
        localStorage.removeItem(histKey);
      } catch {
        setNotice("Device history could not be cleared.");
      }
    }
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
        configure: (v) =>
          setPrefs((p) => ({
            ...p,
            ...v,
            ...(v.save === true ? { historyConsent: true as const } : {}),
          })),
        evidence,
        setEvidence,
        draft,
        setDraft,
        trace,
        setTrace,
        notice,
        runStatus,
        setRunStatus,
        startRun: () => {
          if (activeRun.current) return false;
          activeRun.current = true;
          return true;
        },
        endRun: () => {
          activeRun.current = false;
        },
        aiCalls,
        recordAiCall,
        draftAssistance,
        setDraftAssistance,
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
