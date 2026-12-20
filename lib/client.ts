import { Result } from "./model";
import { aiCallSchema, type AICall } from "./execution-observability";
type ApiEnvelope = { error?: { message?: unknown }; call?: unknown };

export async function readApiJson(
  response: Response,
): Promise<ApiEnvelope | undefined> {
  return response.json().catch(() => undefined);
}

export function apiFailure(response: Response, body: ApiEnvelope | undefined) {
  const message = body?.error?.message;
  if (typeof message === "string" && message) return new Error(message);
  if (response.status === 413)
    return new Error("The request is too large. Try a smaller input.");
  if (response.status === 429)
    return new Error("The request limit was reached. Try again shortly.");
  if (response.status >= 500)
    return new Error(
      "The service is temporarily unavailable. Try again shortly.",
    );
  return new Error("The request could not be completed. Try again.");
}

export async function post<T>(
  path: string,
  data: unknown,
  onAiCall?: (call: AICall) => void,
): Promise<T> {
  const res = await fetch("/api/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const json = await readApiJson(res);
  if (onAiCall) {
    const call = aiCallSchema.safeParse(json?.call);
    if (call.success) onAiCall(call.data);
  }
  if (!res.ok) throw apiFailure(res, json);
  if (json === undefined)
    throw new Error("The service returned an unreadable response. Try again.");
  return json as T;
}
export function download(filename: string, data: unknown, csv = false) {
  const blob = new Blob([csv ? String(data) : JSON.stringify(data, null, 2)], {
    type: csv ? "text/csv;charset=utf-8" : "application/json",
  });
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function exportCSV(result: Result) {
  download(
    "campaign-allocation.csv",
    [
      "channel,currency,amount_minor,expected_outcome,observed_spend_minor",
      ...result.plan.allocations.map((a) =>
        [
          a.channel,
          result.request.currency,
          a.amount,
          a.expected,
          a.evidenceSpend ?? "",
        ].join(","),
      ),
    ].join("\r\n"),
    true,
  );
}
export const errText = (e: unknown) =>
  e instanceof Error ? e.message : "Request failed. Please try again.";
