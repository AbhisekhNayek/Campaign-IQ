import type { ExecutionEvent } from "./execution-observability";
import type { Result, Trace } from "./model";
import { apiFailure, readApiJson } from "./client";

export async function consumeCampaign(
  response: Response,
  onStage: (trace: Trace) => void,
): Promise<Result> {
  if (!response.ok) throw apiFailure(response, await readApiJson(response));
  if (
    response.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !==
    "application/x-ndjson"
  )
    throw new Error("The service did not return a campaign stream. Try again.");
  if (!response.body) throw new Error("The execution stream is unavailable");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let result: Result | undefined;
  function receive(line: string) {
    if (!line.trim()) return;
    if (result)
      throw new Error("The execution stream sent an event after its result");
    const event = JSON.parse(line) as ExecutionEvent;
    switch (event.type) {
      case "stage":
        onStage(event.trace);
        break;
      case "result":
        result = event.result;
        break;
      case "error":
        throw new Error(event.error.message);
      default:
        throw new Error("Unknown execution event");
    }
  }
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += value;
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) receive(line);
    }
    receive(buffer);
    if (!result)
      throw new Error("Execution stream ended before a plan arrived.");
    return result;
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
