import { z } from "zod";
import { body } from "@/lib/http";
import { guarded } from "@/lib/api-access";
import { runSchema, timestamp } from "@/lib/model";
import { atOrBefore } from "@/lib/instant";
import { compareCutoffs } from "@/lib/scenarios";

const ordered = z
  .tuple([timestamp, timestamp])
  .refine(
    ([a, b]) => atOrBefore(a, b),
    "Earlier cutoff must be at or before later cutoff",
  );

export async function POST(req: Request) {
  return guarded(req, "workspace", async () => {
    const { request, evidence, cutoffs } = await body(
      req,
      runSchema.extend({ cutoffs: ordered }),
    );
    return Response.json(await compareCutoffs(request, evidence, cutoffs));
  });
}
