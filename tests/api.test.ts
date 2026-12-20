import { describe, it, expect, vi, afterEach } from "vitest";
import { POST as run } from "../app/api/campaigns/run/route";
import { POST as simulate } from "../app/api/campaigns/simulate/route";
import { POST as verify } from "../app/api/evaluate/route";
import { POST as validate } from "../app/api/evidence/validate/route";
import { POST as understand } from "../app/api/ai/understand/route";
import { POST as creative } from "../app/api/ai/analyze-creative/route";
import { demoRequest as request, demoEvidence as evidence } from "../lib/demo";
import { allocate } from "../lib/engine";
import Papa from "papaparse";
const generate = vi.hoisted(() => vi.fn());
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent: generate };
  },
}));
afterEach(() => {
  vi.unstubAllEnvs();
  generate.mockReset();
});
const req = (data: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(data),
  });
describe("HTTP boundaries", () => {
  it("rejects malformed requests, bad media type and oversized bodies", async () => {
    expect((await run(req({}))).status).toBe(400);
    expect((await run(req({}, { "Content-Type": "text/plain" }))).status).toBe(
      415,
    );
    expect((await run(req("a".repeat(2000001)))).status).toBe(413);
  });
  it("streams stage records followed by a decision", async () => {
    const res = await run(
      req({ request, evidence }, { Accept: "application/x-ndjson" }),
    );
    const events = (await res.text())
      .trim()
      .split("\n")
      .map((s) => JSON.parse(s));
    expect(events.at(-1).result.evaluation.verified).toBe(true);
    expect(events.slice(0, -1)).toHaveLength(16);
  });
  it("returns a structured stream error for infeasibility", async () => {
    const res = await run(
      req(
        { request: { ...request, budget: 1 }, evidence },
        { Accept: "application/x-ndjson" },
      ),
    );
    expect(
      JSON.parse((await res.text()).trim().split("\n").at(-1)!).error.status,
    ).toBe(422);
  });
  it("reports scenario feasibility individually", async () => {
    const res = await simulate(
      req({
        scenarios: [
          { request, evidence },
          { request: { ...request, budget: 1 }, evidence },
        ],
      }),
    );
    const x = await res.json();
    expect(x.scenarios[0].result.evaluation.verified).toBe(true);
    expect(x.scenarios[1].error.status).toBe(422);
  });
  it("independently rejects an altered numerical plan", async () => {
    const plan = allocate(request, evidence);
    plan.allocations[0].expected++;
    const res = await verify(req({ request, evidence, plan }));
    expect((await res.json()).verified).toBe(false);
  });
  it.each(["json", "csv"] as const)(
    "validates %s evidence and marks exclusions",
    async (format) => {
      const res = await validate(
        req({
          format,
          content:
            format === "json"
              ? JSON.stringify(evidence)
              : Papa.unparse(
                  evidence.map((e) => ({
                    ...e,
                    context: e.context ? JSON.stringify(e.context) : "",
                  })),
                ),
          request,
        }),
      );
      const data = await res.json();
      expect(data.evidence).toEqual(evidence);
      expect(data.fingerprint).toHaveLength(64);
      expect(data.review.some((x: { reason: string | null }) => x.reason)).toBe(
        true,
      );
    },
  );
  it("applies pooled thresholds to the import review", async () => {
    const res = await validate(
      req({
        format: "json",
        content: JSON.stringify(evidence),
        request: { ...request, maxCPA: 1 },
      }),
    );
    expect(
      (await res.json()).review.find((r: { id: string }) => r.id === "SYN-101")
        .reason,
    ).toContain("CPA");
  });
  it("preserves the successful sibling of an invalid scenario", async () => {
    const res = await simulate(
      req({
        scenarios: [
          { request, evidence },
          { request: { ...request, budget: -1 }, evidence },
        ],
      }),
    );
    const { scenarios } = await res.json();
    expect(scenarios[0].result.evaluation.verified).toBe(true);
    expect(scenarios[1].error.status).toBe(400);
  });
  it("rejects CSV with an invalid numeric field", async () => {
    const res = await validate(
      req({
        format: "csv",
        content: Papa.unparse([{ ...evidence[0], spend: "=SUM(1,2)" }]),
        request,
      }),
    );
    expect(res.status).toBe(400);
  });
});
describe("Gemini failure handling", () => {
  it("keeps structured runs working without credentials", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    expect((await understand(req({ text: "A brief" }))).status).toBe(503);
    expect((await run(req({ request, evidence }))).status).toBe(200);
  });
  it("aborts a stalled provider call at the configured deadline", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-only");
    vi.useFakeTimers();
    try {
      generate.mockImplementation(
        ({ config }: { config: { abortSignal: AbortSignal } }) =>
          new Promise((_, reject) =>
            config.abortSignal.addEventListener("abort", () =>
              reject(new Error("deadline")),
            ),
          ),
      );
      const response = understand(req({ text: "A brief" }));
      await vi.advanceTimersByTimeAsync(20_001);
      expect((await response).status).toBe(504);
    } finally {
      vi.useRealTimers();
    }
  });
  it("rejects invalid model output", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-only");
    generate.mockResolvedValue({ text: '{"approved":true}' });
    expect((await understand(req({ text: "A brief" }))).status).toBe(502);
  });
  it("redacts provider failures", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-only");
    generate.mockRejectedValue(new Error("SECRET"));
    const res = await understand(req({ text: "A brief" }));
    const payload = await res.json();
    expect(JSON.stringify(payload)).not.toContain("SECRET");
    expect(payload.call).toMatchObject({
      operation: "Brief interpretation",
      status: "Failed",
      inputTokens: null,
      outputTokens: null,
      estimate: null,
    });
  });
  it("records typed output and actual token usage", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-only");
    generate.mockResolvedValue({
      text: '{"budget":"100","notes":"Review dates"}',
      usageMetadata: { promptTokenCount: 24, candidatesTokenCount: 10 },
    });
    const x = await (await understand(req({ text: "100 dollars" }))).json();
    expect(x.result.budget).toBe(10000);
    expect(x.call.inputTokens).toBe(24);
    expect(x.call).toMatchObject({
      status: "Completed",
      operation: "Brief interpretation",
      outputTokens: 10,
      estimate: null,
    });
  });
  it("reports pricing only when configured rates cover the reported Gemini usage", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-only");
    vi.stubEnv("GEMINI_MODEL", "demo-model");
    vi.stubEnv(
      "GEMINI_PRICING_JSON",
      JSON.stringify({
        "demo-model": {
          inputUsdPerMillion: 2,
          outputUsdPerMillion: 4,
          source: "https://example.test/rates",
        },
      }),
    );
    generate.mockResolvedValue({
      text: '{"notes":"Review the objective"}',
      usageMetadata: {
        promptTokenCount: 24,
        candidatesTokenCount: 10,
        thoughtsTokenCount: 4,
        totalTokenCount: 38,
        cachedContentTokenCount: 0,
      },
    });
    const response = await understand(req({ text: "Run a campaign" }));
    const { call } = await response.json();
    expect(call).toMatchObject({
      thinkingTokens: 4,
      cachedInputTokens: 0,
      estimate: { source: "https://example.test/rates" },
    });
    expect(call.estimate.usd).toBeCloseTo(0.000104);
  });
  it("rejects mislabeled images before contacting Gemini", async () => {
    expect(
      (
        await creative(
          req({ text: "", image: { mime: "image/png", data: "aaaaaaaaaaaa" } }),
        )
      ).status,
    ).toBe(400);
    expect(generate).not.toHaveBeenCalled();
  });
});
