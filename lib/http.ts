import { z } from "zod";
import { DomainError } from "./engine";
import type { AICall } from "./execution-observability";
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public call?: AICall,
  ) {
    super(message);
  }
}
export async function body<T extends z.ZodTypeAny>(
  req: Request,
  schema: T,
): Promise<z.infer<T>> {
  if (
    req.headers.get("content-type")?.split(";")[0].trim() !== "application/json"
  )
    throw new HttpError(415, "Send application/json");
  const limit = 2_000_000;
  if (Number(req.headers.get("content-length")) > limit)
    throw new HttpError(413, "Request exceeds 2 MB");
  const reader = req.body?.getReader();
  if (!reader) throw new HttpError(400, "Missing body");
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > limit) {
      await reader.cancel();
      throw new HttpError(413, "Request exceeds 2 MB");
    }
    chunks.push(value);
  }
  let data: unknown;
  try {
    data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new HttpError(400, "Malformed JSON");
  }
  return schema.parse(data);
}
export function failure(e: unknown) {
  const status =
    e instanceof HttpError
      ? e.status
      : e instanceof z.ZodError
        ? 400
        : e instanceof DomainError
          ? 422
          : 500;
  const message =
    e instanceof z.ZodError
      ? e.issues
          .slice(0, 4)
          .map((i) => i.path.join(".") + " " + i.message)
          .join(" / ")
      : e instanceof HttpError || e instanceof DomainError
        ? e.message
        : "Request could not be completed";
  return Response.json(
    {
      error: { status, message },
      ...(e instanceof HttpError && e.call ? { call: e.call } : {}),
    },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}
