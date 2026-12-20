import { Result } from "./model";
import { aiCallSchema, type AICall } from "./execution-observability";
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
  const json = await res.json();
  if (onAiCall) {
    const call = aiCallSchema.safeParse(json.call);
    if (call.success) onAiCall(call.data);
  }
  if (!res.ok) throw new Error(json.error?.message || "Request failed");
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
