import { body, failure } from "@/lib/http";
import { runSchema } from "@/lib/model";
import { runCampaign } from "@/lib/pipeline";
import type { ExecutionEvent } from "@/lib/execution-observability";
export async function POST(req: Request) {
  try {
    const input = await body(req, runSchema);
    if (!req.headers.get("accept")?.includes("application/x-ndjson"))
      return Response.json(await runCampaign(input));
    const encoder = new TextEncoder();
    let cancelled = false;
    const stream = new ReadableStream({
      async start(controller) {
        const send = (data: ExecutionEvent) => {
          if (!cancelled)
            controller.enqueue(encoder.encode(JSON.stringify(data) + "\n"));
        };
        try {
          const result = await runCampaign(input, (trace) =>
            send({ type: "stage", trace }),
          );
          send({ type: "result", result });
        } catch (e) {
          send({ type: "error", ...(await failure(e).json()) });
        }
        if (!cancelled) controller.close();
      },
      cancel() {
        cancelled = true;
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson",
        "Cache-Control": "no-store",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (e) {
    return failure(e);
  }
}
