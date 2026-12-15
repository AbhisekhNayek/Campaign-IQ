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
export const creativeInput = z
  .object({
    text: z.string().trim().max(4000),
    image: z
      .object({
        mime: z.enum(["image/png", "image/jpeg"]),
        data: z
          .string()
          .min(12)
          .max(1400000)
          .regex(/^[A-Za-z0-9+/]+={0,2}$/),
      })
      .strict()
      .optional(),
  })
  .strict()
  .refine((x) => !!x.text || !!x.image, "Supply text or an image");
export const creativeOutput = z
  .object({
    observations: z.array(z.string().max(500)).max(6),
    limitations: z.array(z.string().max(500)).max(6),
  })
  .strict();
