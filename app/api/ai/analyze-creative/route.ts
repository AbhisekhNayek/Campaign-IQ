import { body, failure } from "@/lib/http";
import { analyze } from "@/lib/ai";
import { creativeInput } from "@/lib/ai-schema";
export async function POST(req: Request) {
  try {
    return Response.json(await analyze(await body(req, creativeInput)), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    return failure(e);
  }
}
