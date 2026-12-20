import { body } from "@/lib/http";
import { guarded } from "@/lib/api-access";
import { planSchema, runSchema } from "@/lib/model";
import { evaluate } from "@/lib/evaluator";
export async function POST(req: Request) {
  return guarded(req, "workspace", async () => {
    const x = await body(req, runSchema.extend({ plan: planSchema }));
    return Response.json(evaluate(x.request, x.evidence, x.plan));
  });
}
