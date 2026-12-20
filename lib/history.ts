import { z } from "zod";
import { planSchema, requestSchema, stages, Result } from "./model";
import { engineVersion } from "./engine";
import { evaluate } from "./evaluator";
import { demoEvidence } from "./demo";
import { browserFingerprint } from "./fingerprint";
import { decisionFingerprintSchema } from "./reproducibility";
export const storedCampaign = z.object({
  id: z.string(),
  created: z.string().datetime(),
  engineVersion: z.enum(["1.0.0", "1.1.0", engineVersion]),
  fingerprint: z.string().length(64),
  request: requestSchema,
  plan: planSchema,
  alternative: planSchema.nullable(),
  reproducibility: decisionFingerprintSchema.optional(),
  trace: z.array(
    z.object({
      executionId: z.string(),
      stage: z.enum(stages),
      status: z.enum(["Running", "Completed", "Failed", "Skipped"]),
      started: z.string(),
      finished: z.string().nullable(),
      duration: z.number().nullable(),
      offsetMs: z.number().nonnegative().optional(),
      elapsedMs: z.number().nonnegative().optional(),
      inputs: z.record(z.string(), z.unknown()),
      outputs: z.record(z.string(), z.unknown()),
      refs: z.array(z.string()),
      validation: z.string(),
      error: z.string().nullable(),
      engineVersion: z.string(),
      fingerprint: z.string(),
    }),
  ),
});

export function historyEntries(raw: string | null): unknown[] {
  const value: unknown = JSON.parse(raw ?? "[]");
  if (!Array.isArray(value)) throw new Error("Invalid device history");
  return value;
}
export async function restoreHistory(
  raw: string | null,
): Promise<{ records: Result[]; skipped: number }> {
  const entries = historyEntries(raw);
  if (!entries.length) return { records: [], skipped: 0 };
  const hash = await browserFingerprint(demoEvidence);
  const records: Result[] = [];
  for (const entry of entries) {
    const parsed = storedCampaign.safeParse(entry);
    if (!parsed.success) continue;
    const v = parsed.data;
    if (
      v.fingerprint !== hash ||
      v.trace.length !== stages.length ||
      !v.trace.every(
        (t, i) =>
          t.stage === stages[i] &&
          t.executionId === v.id &&
          t.fingerprint === hash &&
          t.engineVersion === v.engineVersion,
      )
    )
      continue;
    records.push({
      ...v,
      evidence: demoEvidence,
      evaluation: evaluate(v.request, demoEvidence, v.plan),
    });
  }
  return { records, skipped: entries.length - records.length };
}
