import { z } from "zod";
import { body, failure } from "@/lib/http";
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
  try {
    const { request, evidence, cutoffs } = await body(
      req,
      runSchema.extend({ cutoffs: ordered }),
    );
    return Response.json(await compareCutoffs(request, evidence, cutoffs), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return failure(error);
  }
}
