import { z } from "zod";
import type { DecisionFingerprint } from "./reproducibility";

export const channels = [
  "Paid search",
  "Paid social",
  "Display",
  "Email",
  "Video",
] as const;
export const objectives = ["Conversions", "Clicks", "Revenue"] as const;
export const kinds = [
  "Campaign report",
  "Channel performance",
  "Audience",
  "Creative",
  "A/B experiment",
  "Pricing",
  "Delivery",
] as const;
export const channel = z.enum(channels);
export const currency = z.enum(["USD", "EUR", "GBP", "INR"]);
export const amount = z.number().int().nonnegative().max(100_000_000_000);
export const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
  .refine((s) => {
    const t = Date.parse(s + "T00:00:00Z");
    return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s;
  }, "Invalid calendar date");
export const timestamp = z
  .string()
  .datetime({ offset: true })
  .refine(
    (s) =>
      Number.isFinite(Date.parse(s)) && day.safeParse(s.slice(0, 10)).success,
    "Invalid calendar date",
  );
export const ruleSchema = z
  .object({ channel, min: amount, max: amount.nullable() })
  .strict()
  .refine(
    (r) => r.max === null || r.max >= r.min,
    "Maximum spend must cover the minimum",
  );
export const requestSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    objective: z.enum(objectives),
    budget: amount.positive(),
    currency,
    audience: z.string().trim().max(200),
    start: day,
    end: day,
    asOf: timestamp,
    rules: z.array(ruleSchema).min(1).max(channels.length),
    maxCPA: amount.positive().nullable(),
    outcomeTarget: amount.positive().optional(),
    allowUnallocated: z.boolean().optional(),
    extrapolationReason: z.string().trim().min(1).max(300).optional(),
    contributionMarginBps: z.number().int().min(0).max(10000).optional(),
    minROAS: z.number().finite().nonnegative().max(10000).nullable(),
  })
  .strict()
  .superRefine((r, ctx) => {
    if (r.end < r.start)
      ctx.addIssue({
        code: "custom",
        path: ["end"],
        message: "End date precedes start date",
      });
    if (new Set(r.rules.map((x) => x.channel)).size !== r.rules.length)
      ctx.addIssue({
        code: "custom",
        path: ["rules"],
        message: "Each channel may appear once",
      });
  });
const textDetail = z.string().trim().min(1).max(400);
export const contextSchema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("Audience"),
      segment: textDetail,
      definition: textDetail,
    })
    .strict(),
  z
    .object({
      type: z.literal("Creative"),
      assetId: textDetail,
      format: z.enum(["Image", "Video", "Copy"]),
      description: textDetail,
    })
    .strict(),
  z
    .object({
      type: z.literal("A/B experiment"),
      variantA: z
        .object({ label: textDetail, visitors: amount, conversions: amount })
        .strict(),
      variantB: z
        .object({ label: textDetail, visitors: amount, conversions: amount })
        .strict(),
      observation: textDetail,
    })
    .strict(),
  z
    .object({
      type: z.literal("Pricing"),
      quoteId: textDetail,
      unit: z.enum(["click", "impression", "placement"]),
      unitPrice: amount,
      validUntil: day,
    })
    .strict(),
  z
    .object({
      type: z.literal("Delivery"),
      placement: textDetail,
      periodStart: day,
      periodEnd: day,
    })
    .strict(),
  z
    .object({
      type: z.literal("Campaign report"),
      campaignId: textDetail,
      summary: textDetail,
    })
    .strict(),
]);
export const recordSchema = z
  .object({
    id: z.string().regex(/^[a-zA-Z0-9_.-]{1,80}$/),
    source: z.string().trim().min(1).max(150),
    provenance: z.string().trim().min(1).max(350),
    kind: z.enum(kinds),
    channel,
    currency,
    reportDate: day,
    availableAt: timestamp.nullable(),
    audience: z.string().trim().max(200),
    context: contextSchema.optional(),
    synthetic: z.boolean(),
    spend: amount.nullable(),
    impressions: amount.nullable(),
    clicks: amount.nullable(),
    conversions: amount.nullable(),
    revenue: amount.nullable(),
  })
  .strict()
  .refine(
    (e) => !e.context || e.context.type === e.kind,
    "Context must match the evidence type",
  );
export const maxEvidenceRows = 1000;
export const datasetSchema = z
  .array(recordSchema)
  .min(1)
  .max(maxEvidenceRows)
  .refine(
    (a) => new Set(a.map((r) => r.id)).size === a.length,
    "Duplicate evidence identifiers",
  );
export const runSchema = z
  .object({ request: requestSchema, evidence: datasetSchema })
  .strict();
export type Channel = z.infer<typeof channel>;
export type Campaign = z.infer<typeof requestSchema>;
export type Evidence = z.infer<typeof recordSchema>;
export type RunInput = z.infer<typeof runSchema>;
export const metricsSchema = z
  .object({
    impressions: z.number().int().nonnegative().nullable(),
    clicks: z.number().int().nonnegative().nullable(),
    conversions: z.number().int().nonnegative().nullable(),
    ctr: z.number().nullable(),
    cpc: z.number().nullable(),
    cpm: z.number().nullable(),
    cpa: z.number().nullable(),
    roas: z.number().nullable(),
    conversionRate: z.number().nullable(),
    costPerOutcome: z.number().nullable(),
    breakEvenROAS: z.number().nullable(),
    breakEvenCPA: z.number().nullable(),
  })
  .strict();
export const allocationSchema = z
  .object({
    channel,
    amount,
    evidenceSpend: z
      .number()
      .int()
      .positive()
      .max(100_000_000_000_000)
      .optional(),
    expected: z.number().nonnegative(),
    observedRange: z
      .tuple([z.number().nonnegative(), z.number().nonnegative()])
      .nullable(),
    metrics: metricsSchema,
    refs: z.array(z.string()).max(1000),
  })
  .strict();
export const planSchema = z
  .object({
    allocations: z.array(allocationSchema).max(5),
    allocated: amount,
    unallocated: amount.optional(),
    budgetUtilization: z.number().min(0).max(100).optional(),
    expected: z.number().nonnegative(),
    objective: z.enum(objectives),
    model: z.enum(["bounded-linear-v1", "bounded-linear-v2"]),
  })
  .strict();
export type Plan = z.infer<typeof planSchema>;
export type Check = {
  name: string;
  status: "Passed" | "Failed" | "Warning" | "Skipped" | "Insufficient evidence";
  expected: string;
  actual: string;
  detail: string;
};
export type Evaluation = { verified: boolean; checks: Check[] };
export const stages = [
  "Marketing request",
  "Request understanding",
  "Evidence retrieval",
  "Temporal validation",
  "Reasoning engine",
  "Campaign decision",
  "Independent evaluator",
  "Final campaign plan",
] as const;
export type Stage = (typeof stages)[number];
export type Trace = {
  executionId: string;
  stage: Stage;
  status: "Running" | "Completed" | "Failed" | "Skipped";
  started: string;
  finished: string | null;
  duration: number | null;
  offsetMs?: number;
  elapsedMs?: number;
  inputs: Record<string, unknown>;
  outputs: Record<string, unknown>;
  refs: string[];
  validation: string;
  error: string | null;
  engineVersion: string;
  fingerprint: string;
};
export type Result = {
  id: string;
  created: string;
  engineVersion: string;
  fingerprint: string;
  request: Campaign;
  evidence: Evidence[];
  plan: Plan;
  evaluation: Evaluation;
  trace: Trace[];
  alternative: Plan | null;
  reproducibility?: DecisionFingerprint;
};
export const money = (minor: number, unit: string = "USD", digits = 2) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: unit,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(minor / 100);
export const num = (v: number | null, d = 2) =>
  v === null ? "—" : v.toLocaleString("en-US", { maximumFractionDigits: d });
