import { z } from "zod";
import {
  amount,
  channel,
  currency,
  day,
  objectives,
  ruleSchema,
  timestamp,
} from "./model";
export const interpretation = z
  .object({
    name: z.string().min(1).max(100).optional(),
    objective: z.enum(objectives).optional(),
    budget: amount.positive().optional(),
    currency: currency.optional(),
    audience: z.string().max(200).optional(),
    start: day.optional(),
    end: day.optional(),
    asOf: timestamp.optional(),
    rules: z.array(ruleSchema).min(1).max(channel.options.length).optional(),
    maxCPA: amount.positive().nullable().optional(),
    minROAS: z.number().nonnegative().max(10000).nullable().optional(),
    notes: z.string().max(600),
  })
  .strict();
export const creativeMaxBytes = 700_000;
const creativeImage = z
  .object({
    mime: z.enum(["image/png", "image/jpeg"]),
    data: z
      .string()
      .min(12)
      .max(Math.ceil(creativeMaxBytes / 3) * 4)
      .regex(/^[A-Za-z0-9+/]+={0,2}$/),
  })
  .strict();

export const creativeInput = z
  .object({
    text: z.string().trim().max(4000).default(""),
    audience: z.string().trim().max(600).optional(),
    brandReference: z.string().trim().max(1500).optional(),
    image: creativeImage.optional(),
    variantB: creativeImage.optional(),
  })
  .strict()
  .refine((x) => !!x.text || !!x.image, "Supply a creative brief or image")
  .refine(
    (x) => !x.variantB || !!x.image,
    "Upload Variant A before comparing Variant B",
  );

export const creativeDimensions = [
  ["visualMessaging", "Visual messaging"],
  ["readability", "Readability"],
  ["callToAction", "Call-to-action clarity"],
  ["audienceRelevance", "Audience relevance"],
  ["brandConsistency", "Brand consistency"],
  ["comparison", "Qualitative A/B differences"],
] as const;
const qualitative = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine(
    (value) =>
      !/[\p{N}%]|\b(?:roi|roas|ctr|cpa|cpc|cpm|lift|uplift|conversion rates?|confidence intervals?|statistical(?:ly)? significan\w*|return on investment|predict\w*|will convert|will outperform|will increase|will drive|guaranteed)\b/iu.test(
        value,
      ),
    "Use qualitative observations without numerical or performance claims",
  );
export const creativeOutput = z
  .object({
    visualMessaging: qualitative,
    readability: qualitative,
    callToAction: qualitative,
    audienceRelevance: qualitative.nullable(),
    brandConsistency: qualitative.nullable(),
    comparison: qualitative.nullable(),
  })
  .strict();
export type CreativeReview = z.infer<typeof creativeOutput>;
