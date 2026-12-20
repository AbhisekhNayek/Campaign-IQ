import "server-only";
import { failure } from "./http";
import { runCampaign } from "./pipeline";
import type { ExecutionEvent } from "./execution-observability";
import type { RunInput } from "./model";

export function campaignResponse(
  req: Request,
  input: RunInput,
  onFinish: () => void,
) {
  if (!req.headers.get("accept")?.includes("application/x-ndjson")) {
    return runCampaign(input).then((result) => Response.json(result));
  }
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
      } catch (error) {
        if (!cancelled)
          send({ type: "error", ...(await failure(error).json()) });
      } finally {
        onFinish();
        if (!cancelled) controller.close();
      }
    },
    cancel() {
      cancelled = true;
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson",
      "X-Accel-Buffering": "no",
    },
  });
}
