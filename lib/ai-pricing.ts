import "server-only";
import { z } from "zod";

const rates = z.record(
  z.string(),
  z
    .object({
      inputUsdPerMillion: z.number().nonnegative(),
      outputUsdPerMillion: z.number().nonnegative(),
      source: z.url().refine((value) => new URL(value).protocol === "https:"),
    })
    .strict(),
);

export function estimateAiCost(
  model: string,
  usage: {
    inputTokens: number | null;
    outputTokens: number | null;
    thinkingTokens: number | null;
    cachedInputTokens: number | null;
    totalTokens: number | null;
  },
  config: string | undefined,
) {
  // Standard text/image token rates cannot price cached or unaccounted token categories.
  const {
    inputTokens,
    outputTokens,
    thinkingTokens,
    cachedInputTokens,
    totalTokens,
  } = usage;
  if (
    !config ||
    inputTokens === null ||
    outputTokens === null ||
    (cachedInputTokens ?? 0) > 0
  )
    return null;
  const billableOutput = outputTokens + (thinkingTokens ?? 0);
  if (totalTokens !== inputTokens + billableOutput) return null;
  try {
    const parsed = rates.safeParse(JSON.parse(config));
    if (!parsed.success || !Object.hasOwn(parsed.data, model)) return null;
    const rate = parsed.data[model];
    const usd =
      inputTokens * (rate.inputUsdPerMillion / 1_000_000) +
      billableOutput * (rate.outputUsdPerMillion / 1_000_000);
    return Number.isFinite(usd) ? { usd, source: rate.source } : null;
  } catch {
    return null;
  }
}
