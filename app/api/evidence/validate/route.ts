import { z } from "zod";
import { body, failure } from "@/lib/http";
import { parseImport } from "@/lib/import";
import { fingerprint } from "@/lib/pipeline";
import { exclusion } from "@/lib/engine";
import { requestSchema } from "@/lib/model";
export async function POST(req: Request) {
  try {
    const x = await body(
      req,
      z
        .object({
          format: z.enum(["csv", "json"]),
          content: z.string().min(1).max(1500000),
          request: requestSchema,
        })
        .strict(),
    );
    const evidence = parseImport(x.format, x.content);
    return Response.json({
      evidence,
      fingerprint: fingerprint(evidence),
      review: evidence.map((e) => ({
        id: e.id,
        reason: exclusion(e, x.request),
      })),
    });
  } catch (e) {
    return failure(e);
  }
}
