import { body, failure } from "@/lib/http";
import { z } from "zod";
import { runSchema, planSchema } from "@/lib/model";
import { runCampaign } from "@/lib/pipeline";
import { decisionFingerprintSchema } from "@/lib/reproducibility";
import { compareReplay } from "@/lib/decision-fingerprint";

export async function POST(req: Request) {
  try {
    const { baseline, originalOutput, ...input } = await body(
      req,
      runSchema.extend({
        baseline: decisionFingerprintSchema,
        originalOutput: z
          .object({ plan: planSchema, alternative: planSchema.nullable() })
          .strict(),
      }),
    );
    const result = await runCampaign(input);
    return Response.json(
      compareReplay(baseline, result.reproducibility, originalOutput),
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return failure(error);
  }
}
