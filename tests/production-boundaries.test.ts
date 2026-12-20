import { afterEach, expect, it, vi } from "vitest";
import { POST as demo } from "../app/api/demo/route";
import { POST as run } from "../app/api/campaigns/run/route";
import { POST as ai } from "../app/api/ai/understand/route";
import { POST as evaluate } from "../app/api/evaluate/route";
import { consumeCampaign } from "../lib/campaign-stream";
import { createApiLimiter } from "../lib/api-access";
import { demoRequest, demoEvidence } from "../lib/demo";

const fullInput = { request: demoRequest, evidence: demoEvidence };
const origin = "https://campaign.example";
const post = (data: unknown, headers: HeadersInit = {}) => {
  const merged = new Headers(headers);
  merged.set("Content-Type", "application/json");
  return new Request(origin + "/api", {
    method: "POST",
    headers: merged,
    body: JSON.stringify(data),
  });
};

afterEach(() => {
  vi.unstubAllEnvs();
});

it("gives the public deployment only the synthetic demo API", async () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("CAMPAIGNIQ_ACCESS_MODE", "");
  expect((await run(post(fullInput))).status).toBe(403);
  expect((await evaluate(post(fullInput))).status).toBe(403);
  expect((await ai(post({ text: "Sample campaign" }))).status).toBe(403);
  expect(
    (
      await demo(
        post({
          operation: "run",
          caseId: "growth",
          request: { name: "Private input" },
        }),
      )
    ).status,
  ).toBe(400);
  const streamed = await demo(
    post(
      { operation: "run", caseId: "growth" },
      { Accept: "application/x-ndjson" },
    ),
  );
  expect(streamed.headers.get("Cache-Control")).toBe("private, no-store");
  const result = await consumeCampaign(streamed, () => {});
  expect(result.evidence.every((row) => row.synthetic)).toBe(true);
  expect(result.request).toMatchObject({ currency: "INR", budget: 10_000_000 });
  expect(result.evaluation.verified).toBe(true);
});

it("requires a configured private gateway credential for arbitrary input", async () => {
  vi.stubEnv("CAMPAIGNIQ_ACCESS_MODE", "private");
  vi.stubEnv("CAMPAIGNIQ_WORKSPACE_TOKEN", "");
  expect((await run(post(fullInput))).status).toBe(503);
  const credential = "s".repeat(40);
  vi.stubEnv("CAMPAIGNIQ_WORKSPACE_TOKEN", credential);
  const denied = await run(post(fullInput));
  expect(denied.status).toBe(401);
  expect(denied.headers.get("WWW-Authenticate")).toContain("Bearer");
  const allowed = await run(
    post(fullInput, { Authorization: "Bearer " + credential, Origin: origin }),
  );
  expect(allowed.status).toBe(200);
  expect(allowed.headers.get("Cache-Control")).toBe("private, no-store");
  expect((await allowed.json()).evaluation.verified).toBe(true);
});

it("enforces the configured browser origin and a smaller request limit for text and fixture routes", async () => {
  vi.stubEnv("CAMPAIGNIQ_ACCESS_MODE", "local");
  vi.stubEnv("CAMPAIGNIQ_ORIGIN", origin);
  const command = { operation: "run", caseId: "growth" };
  expect(
    (await demo(post(command, { Origin: "https://another.example" }))).status,
  ).toBe(403);
  expect(
    (await demo(post(command, { "Sec-Fetch-Site": "cross-site" }))).status,
  ).toBe(403);
  expect(
    (
      await demo(
        post(command, {
          Origin: "https://another.example",
          "Sec-Fetch-Site": "same-origin",
        }),
      )
    ).status,
  ).toBe(403);
  expect(
    (
      await demo(
        post({ ...command, padding: " ".repeat(5000) }, { Origin: origin }),
      )
    ).status,
  ).toBe(413);
  expect(
    (await ai(post({ text: "x".repeat(33_000) }, { Origin: origin }))).status,
  ).toBe(413);
});

it("uses browser metadata when the Next.js bind address differs from the same-origin client", async () => {
  vi.stubEnv("CAMPAIGNIQ_ORIGIN", "");
  const response = await demo(
    post(
      { operation: "run", caseId: "growth" },
      { Origin: "http://127.0.0.1:3217", "Sec-Fetch-Site": "same-origin" },
    ),
  );
  expect(response.status).toBe(200);
  await expect(response.json()).resolves.toMatchObject({
    evaluation: { verified: true },
  });
});

it("bounds concurrent work and budgets new requests separately across time windows", () => {
  let time = 0;
  const acquire = createApiLimiter(() => time);
  const first = acquire("ai");
  const second = acquire("ai");
  expect(() => acquire("ai")).toThrow(
    expect.objectContaining({ status: 429, headers: { "Retry-After": "1" } }),
  );
  for (let count = 0; count < 10; count++) {
    if (count === 0) {
      second();
      second();
    }
    acquire("ai")();
  }
  expect(() => acquire("ai")).toThrow(
    expect.objectContaining({ status: 429, headers: { "Retry-After": "60" } }),
  );
  time = 60_000;
  const third = acquire("ai");
  expect(() => acquire("ai")).toThrow(expect.objectContaining({ status: 429 }));
  first();
  third();
  acquire("ai")();
});

it("returns only comparable data for a shared public scenario baseline", async () => {
  const scenario = {
    operation: "scenario",
    caseId: "growth",
    budget: 8_000_000,
  };
  const [a, b] = await Promise.all([
    demo(post(scenario)),
    demo(post(scenario)),
  ]);
  const first = (await a.json()).scenarios;
  const second = (await b.json()).scenarios;
  expect(first[0].result).toEqual(second[0].result);
  expect(Object.keys(first[0].result).sort()).toEqual([
    "evaluation",
    "plan",
    "request",
  ]);
  expect(first[1].result.plan.allocated).toBe(8_000_000);
});
