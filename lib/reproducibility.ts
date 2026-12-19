import { z } from "zod";

const digest = z.string().regex(/^[a-f0-9]{64}$/);
export const decisionFingerprintSchema = z
  .object({
    format: z.literal("ciq-decision-v1"),
    engineVersion: z.string().min(1).max(32),
    evidence: digest,
    inputs: digest,
    configuration: z
      .object({
        model: z.enum(["bounded-linear-v1", "bounded-linear-v2"]),
        funding: z.enum(["full", "up-to-budget", "minimum-cost"]),
        extrapolation: z.boolean(),
      })
      .strict(),
    output: digest,
    decision: digest,
  })
  .strict();
export type DecisionFingerprint = z.infer<typeof decisionFingerprintSchema>;
