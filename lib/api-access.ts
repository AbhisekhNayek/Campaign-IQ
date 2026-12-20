import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { failure, HttpError } from "./http";
import { accessMode } from "./access-mode";

const profiles = {
  workspace: { requests: 90, concurrent: 8 },
  ai: { requests: 12, concurrent: 2 },
  demo: { requests: 120, concurrent: 8 },
};
type Profile = keyof typeof profiles;
const windowMs = 60_000;

// A bounded process-wide backstop. Ingress provides per-user/IP quotas.
export function createApiLimiter(now = () => performance.now()) {
  const buckets = new Map<
    Profile,
    { expires: number; requests: number; active: number }
  >();
  return (profile: Profile) => {
    let bucket = buckets.get(profile);
    const time = now();
    if (!bucket) {
      bucket = { expires: time + windowMs, requests: 0, active: 0 };
      buckets.set(profile, bucket);
    } else if (bucket.expires <= time) {
      bucket.expires = time + windowMs;
      bucket.requests = 0;
    }
    const rule = profiles[profile];
    const concurrent =
      process.env.RENDER === "true"
        ? Math.min(rule.concurrent, 4)
        : rule.concurrent;
    if (bucket.active >= concurrent || bucket.requests >= rule.requests) {
      const retry =
        bucket.active >= concurrent
          ? 1
          : Math.ceil((bucket.expires - time) / 1000);
      throw new HttpError(
        429,
        "Request limit reached. Try again shortly.",
        undefined,
        { "Retry-After": String(retry) },
      );
    }
    bucket.requests++;
    bucket.active++;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      bucket.active--;
    };
  };
}

const limit = createApiLimiter();
const hash = (text: string) => createHash("sha256").update(text).digest();

function checkAccess(req: Request, profile: Profile) {
  const origin = req.headers.get("origin");
  const configured = process.env.CAMPAIGNIQ_ORIGIN;
  const site = req.headers.get("sec-fetch-site");
  // Next can construct req.url from the server's bind address. Browser
  // Fetch Metadata describes the actual origin used for the request.
  const matches = configured
    ? origin === configured
    : site === "same-origin" || origin === new URL(req.url).origin;
  if (site === "cross-site" || site === "same-site" || (origin && !matches)) {
    throw new HttpError(403, "Use the same origin to submit requests");
  }
  if (profile === "demo") return;
  const mode = accessMode();
  if (mode === "local") return;
  if (mode !== "private")
    throw new HttpError(
      403,
      "Workspace APIs are unavailable on this deployment",
    );
  const expectedToken = process.env.CAMPAIGNIQ_WORKSPACE_TOKEN;
  if (!expectedToken || expectedToken.length < 32)
    throw new HttpError(503, "Private workspace access is not configured");
  const authorization = req.headers.get("authorization") ?? "";
  if (!timingSafeEqual(hash(authorization), hash("Bearer " + expectedToken)))
    throw new HttpError(
      401,
      "Workspace access requires an authorized gateway",
      undefined,
      { "WWW-Authenticate": 'Bearer realm="CampaignIQ"' },
    );
}

export async function guarded(
  req: Request,
  profile: Profile,
  handler: (release: () => void) => Promise<Response>,
  streamOwnsRelease = false,
) {
  let release: (() => void) | undefined;
  try {
    checkAccess(req, profile);
    release = limit(profile);
    const response = await handler(release);
    response.headers.set("Cache-Control", "private, no-store");
    if (
      streamOwnsRelease &&
      response.headers.get("Content-Type") === "application/x-ndjson"
    )
      release = undefined;
    return response;
  } catch (error) {
    return failure(error);
  } finally {
    release?.();
  }
}
