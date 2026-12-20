import { z } from "zod";
import { body } from "@/lib/http";
import { guarded } from "@/lib/api-access";
import { understand } from "@/lib/ai";
export const runtime = "nodejs";
export const maxDuration = 45;

export async function POST(req: Request) {
  return guarded(req, "ai", async () => {
    const x = await body(
      req,
      z.object({ text: z.string().trim().min(1).max(4000) }).strict(),
      32_000,
    );
    return Response.json(await understand(x.text));
  });
}
