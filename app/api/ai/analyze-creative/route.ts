import { body } from "@/lib/http";
import { guarded } from "@/lib/api-access";
import { analyze } from "@/lib/ai";
import { creativeInput } from "@/lib/ai-schema";
export async function POST(req: Request) {
  return guarded(req, "ai", async () =>
    Response.json(await analyze(await body(req, creativeInput))),
  );
}
