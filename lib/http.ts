import { z } from "zod";
import { DomainError } from "./engine";
import type { AICall } from "./execution-observability";
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public call?: AICall,
    public headers?: HeadersInit,
  ) {
    super(message);
  }
}
export async function body<T extends z.ZodTypeAny>(
  req: Request,
  schema: T,
  limit = 2_000_000,
): Promise<z.infer<T>> {
  if (
    req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  )
    throw new HttpError(415, "Send application/json");
  const tooLarge = () =>
    new HttpError(413, "Request exceeds " + limit + " bytes");
  if (Number(req.headers.get("content-length")) > limit) throw tooLarge();
  const reader = req.body?.getReader();
  if (!reader) throw new HttpError(400, "Missing body");
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    void reader.cancel().catch(() => {});
  }, 10_000);
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (timedOut) throw new HttpError(408, "Request body timed out");
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) {
        void reader.cancel().catch(() => {});
        throw tooLarge();
      }
      chunks.push(value);
    }
  } finally {
    clearTimeout(timer);
    reader.releaseLock();
  }
  let data: unknown;
  try {
    data = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)),
    );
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
  const headers = new Headers(e instanceof HttpError ? e.headers : undefined);
  headers.set("Cache-Control", "private, no-store");
  return Response.json(
    {
      error: { status, message },
      ...(e instanceof HttpError && e.call ? { call: e.call } : {}),
    },
    { status, headers },
  );
}
