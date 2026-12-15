import { z } from "zod";
import { body, failure } from "@/lib/http";
import { runSchema } from "@/lib/model";
import { runCampaign } from "@/lib/pipeline";
export async function POST(req: Request) {
  try {
    const scenarios = await body(
      req,
      z.object({ scenarios: z.array(z.unknown()).min(2).max(5) }).strict(),
    );
    return Response.json({
      scenarios: await Promise.all(
        scenarios.scenarios.map(async (s) => {
          try {
            return { result: await runCampaign(runSchema.parse(s)) };
          } catch (e) {
            return (await failure(e).json()) as { error: { message: string } };
          }
        }),
      ),
    });
  } catch (e) {
    return failure(e);
  }
}
