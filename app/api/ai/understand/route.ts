import { z } from "zod";
import { body, failure } from "@/lib/http";
import { understand } from "@/lib/ai";
export async function POST(req: Request) {
  try {
    const x = await body(
      req,
      z.object({ text: z.string().trim().min(1).max(4000) }).strict(),
    );
    return Response.json(await understand(x.text));
  } catch (e) {
    return failure(e);
  }
}
