import { body, failure } from "@/lib/http";
import { planSchema, runSchema } from "@/lib/model";
import { evaluate } from "@/lib/evaluator";
export async function POST(req: Request) {
  try {
    const x = await body(req, runSchema.extend({ plan: planSchema }));
    return Response.json(evaluate(x.request, x.evidence, x.plan));
  } catch (e) {
    return failure(e);
  }
}
