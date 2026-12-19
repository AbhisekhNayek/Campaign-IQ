import { z } from "zod";
import { body, failure } from "@/lib/http";
import { datasetSchema, requestSchema, runSchema } from "@/lib/model";
import { runScenario } from "@/lib/scenarios";

const batch = z
  .object({
    scenarios: z.array(z.unknown()).min(2).max(5),
    evidence: datasetSchema.optional(),
  })
  .strict();

export async function POST(req: Request) {
  try {
    const { scenarios, evidence } = await body(req, batch);
    const results = await Promise.all(
      scenarios.map(async (scenario) => {
        try {
          const input = evidence
            ? { request: requestSchema.parse(scenario), evidence }
            : runSchema.parse(scenario);
          return await runScenario(input.request, input.evidence);
        } catch (error) {
          return await failure(error).json();
        }
      }),
    );
    return Response.json(
      { scenarios: results },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return failure(error);
  }
}
