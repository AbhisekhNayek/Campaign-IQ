import { guarded } from "@/lib/api-access";
import { body } from "@/lib/http";
import { runSchema } from "@/lib/model";
import { campaignResponse } from "@/lib/stream-response";

export const runtime = "nodejs";
export const maxDuration = 30;

export function POST(req: Request) {
  return guarded(
    req,
    "workspace",
    async (release) => {
      return campaignResponse(req, await body(req, runSchema), release);
    },
    true,
  );
}
