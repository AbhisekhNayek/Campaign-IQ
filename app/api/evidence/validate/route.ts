import { z } from "zod";
import { body } from "@/lib/http";
import { guarded } from "@/lib/api-access";
import { parseImport } from "@/lib/import";
import { fingerprint } from "@/lib/pipeline";
import { reviewEvidence } from "@/lib/engine";
import { requestSchema } from "@/lib/model";
export async function POST(req: Request) {
  return guarded(req, "workspace", async () => {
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
      review: reviewEvidence(x.request, evidence),
    });
  });
}
