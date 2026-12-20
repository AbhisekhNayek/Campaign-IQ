import { z } from "zod";
import { stages, type Trace, type Result } from "./model";

const token = z.number().int().nonnegative().nullable();
export const aiCallSchema = z.object({
  model: z.string(),
  started: z.string().datetime(),
  duration: z.number().nonnegative(),
  inputTokens: token,
  outputTokens: token,
  id: z.string().uuid().optional(),
  operation: z.enum(["Brief interpretation", "Creative analysis"]).optional(),
  status: z.enum(["Completed", "Failed"]).optional(),
  finished: z.string().datetime().optional(),
  thinkingTokens: token.optional(),
  cachedInputTokens: token.optional(),
  estimate: z
    .object({
      usd: z.number().nonnegative(),
      source: z.url({ protocol: /^https$/ }),
    })
    .nullable()
    .optional(),
  error: z.string().nullable().optional(),
});
export type AICall = z.infer<typeof aiCallSchema>;

export type RunStatus = {
  phase: "idle" | "running" | "completed" | "failed";
  error?: string;
};
export type ExecutionEvent =
  | { type: "stage"; trace: Trace }
  | { type: "result"; result: Result }
  | { type: "error"; error: { status: number; message: string } };

export function mergeTrace(current: Trace[], next: Trace) {
  const execution = current[0]?.executionId === next.executionId ? current : [];
  const prior = execution.find((row) => row.stage === next.stage);
  if (prior && prior.status !== "Running" && next.status === "Running")
    return execution;
  return [...execution.filter((row) => row.stage !== next.stage), next].sort(
    (a, b) => stages.indexOf(a.stage) - stages.indexOf(b.stage),
  );
}

export function linkedAssistance(trace: Trace[]) {
  const parsed = aiCallSchema.safeParse(
    trace.find((row) => row.stage === "Request understanding")?.outputs
      .geminiCall,
  );
  return parsed.success ? parsed.data : null;
}

export function attachAssistance(trace: Trace, call: AICall | null) {
  return call && trace.stage === "Request understanding"
    ? {
        ...trace,
        inputs: { ...trace.inputs, assistance: "Reviewed Gemini draft" },
        outputs: { ...trace.outputs, geminiCall: call },
      }
    : trace;
}

export function summarizeExecution(trace: Trace[]) {
  const terminal = trace.find((row) => row.stage === "Final campaign plan");
  const stopped =
    terminal?.finished !== null && terminal?.finished !== undefined;
  const last = trace.filter((row) => row.finished !== null).at(-1);
  const retrieved = trace.find(
    (row) => row.stage === "Evidence retrieval",
  )?.outputs;
  const temporal = trace.find(
    (row) => row.stage === "Temporal validation",
  )?.outputs;
  const reasoning = trace.find(
    (row) => row.stage === "Reasoning engine",
  )?.outputs;
  const verification = trace.find(
    (row) => row.stage === "Independent evaluator",
  )?.outputs;
  const count = (value: unknown) =>
    typeof value === "number" && Number.isFinite(value) ? value : null;
  return {
    completed: trace.filter((row) => row.status === "Completed").length,
    failedStages: trace.filter((row) => row.status === "Failed").length,
    skipped: trace.filter((row) => row.status === "Skipped").length,
    duration: stopped
      ? (last?.elapsedMs ??
        (trace[0] && last?.finished
          ? Date.parse(last.finished) - Date.parse(trace[0].started)
          : null))
      : null,
    observedElapsed: last?.elapsedMs ?? null,
    retrieved: count(retrieved?.records),
    timely: count(temporal?.eligible),
    excluded: count(temporal?.excluded),
    cited: count(reasoning?.citedRecords),
    validationFailures: count(verification?.failedChecks),
    cacheHits: null,
    start: trace[0]?.started ?? null,
    end: stopped ? (last?.finished ?? null) : null,
  };
}
