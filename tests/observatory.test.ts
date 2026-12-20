import { describe, it, expect } from "vitest";
import { POST as campaign } from "../app/api/campaigns/run/route";
import { consumeCampaign } from "../lib/campaign-stream";
import {
  mergeTrace,
  summarizeExecution,
  type ExecutionEvent,
} from "../lib/execution-observability";
import { estimateAiCost } from "../lib/ai-pricing";
import { demoEvidence, demoRequest } from "../lib/demo";
import { stages, type Trace } from "../lib/model";

async function run(budget = demoRequest.budget) {
  return campaign(
    new Request("http://localhost/api/campaigns/run", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/x-ndjson",
      },
      body: JSON.stringify({
        request: { ...demoRequest, budget },
        evidence: demoEvidence,
      }),
    }),
  );
}
describe("campaign execution events", () => {
  it("tracks stage transitions, actual cutoff counts, calculations, and terminal elapsed time", async () => {
    let trace: Trace[] = [];
    const events: Trace[] = [];
    const result = await consumeCampaign(await run(), (row) => {
      events.push(row);
      trace = mergeTrace(trace, row);
    });
    expect(events.map((row) => row.status)).toEqual(
      stages.flatMap(() => ["Running", "Completed"]),
    );
    expect(events.every((row) => row.executionId === result.id)).toBe(true);
    const offsets = events.map((row) => row.elapsedMs ?? row.offsetMs!);
    expect(offsets).toEqual([...offsets].sort((a, b) => a - b));
    expect(trace).toEqual(result.trace);
    expect(trace[3].outputs).toMatchObject({ eligible: 21, excluded: 2 });
    expect(trace[3].outputs.exclusions).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: "SYN-LATE" })]),
    );
    expect(trace[4].outputs.channels).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          channel: "Paid search",
          observedSpendMinor: 5940000,
          observedOutcomes: 1504,
          allocatedMinor: 5400000,
        }),
      ]),
    );
    const summary = summarizeExecution(trace);
    expect(summary).toMatchObject({
      retrieved: 23,
      timely: 21,
      excluded: 2,
      cited: 12,
      validationFailures: 0,
      failedStages: 0,
      completed: 8,
      cacheHits: null,
    });
    expect(summary.duration).toBe(trace[7].elapsedMs);
  });
  it("keeps failed and blocked events when no result is released", async () => {
    let trace: Trace[] = [];
    await expect(
      consumeCampaign(await run(1), (row) => {
        trace = mergeTrace(trace, row);
      }),
    ).rejects.toThrow(/minimum/);
    expect(trace[4]).toMatchObject({
      status: "Failed",
      validation: "Failed",
      error: expect.stringMatching(/minimum/),
    });
    expect(trace.slice(5).map((row) => row.status)).toEqual([
      "Skipped",
      "Skipped",
      "Skipped",
    ]);
    expect(summarizeExecution(trace)).toMatchObject({
      duration: trace[4].elapsedMs,
      validationFailures: null,
      failedStages: 1,
      skipped: 3,
    });
  });
  it("allows an abandoned stream to close while a replacement run completes", async () => {
    const response = await run();
    const reader = response.body!.getReader();
    expect((await reader.read()).done).toBe(false);
    await reader.cancel();
    expect((await reader.read()).done).toBe(true);
    const replacement = await consumeCampaign(await run(), () => {});
    expect(replacement.evaluation.verified).toBe(true);
  });
  it("decodes split NDJSON records and accepts a complete terminal record without trailing newline", async () => {
    const response = await run();
    const source = (await response.text()).trimEnd();
    const encoded = new TextEncoder().encode(source);
    const copy = new Response(
      new ReadableStream({
        start(controller) {
          for (let i = 0; i < encoded.length; i += 87)
            controller.enqueue(encoded.subarray(i, i + 87));
          controller.close();
        },
      }),
      { headers: response.headers },
    );
    const transitions: Trace[] = [];
    expect(
      (await consumeCampaign(copy, (row) => transitions.push(row))).evaluation
        .verified,
    ).toBe(true);
    expect(transitions).toHaveLength(16);
    const [first] = source.split("\n");
    const start = JSON.parse(first) as Extract<
      ExecutionEvent,
      { type: "stage" }
    >;
    expect(summarizeExecution([start.trace]).duration).toBeNull();
    await expect(
      consumeCampaign(
        new Response(first, { headers: response.headers }),
        () => {},
      ),
    ).rejects.toThrow(/ended before/);
  });
  it("shows a recoverable message for gateway failures and unexpected HTML", async () => {
    await expect(
      consumeCampaign(
        new Response("FUNCTION_INVOCATION_TIMEOUT", { status: 504 }),
        () => {},
      ),
    ).rejects.toThrow("temporarily unavailable");
    await expect(
      consumeCampaign(
        new Response("<html>Deployment protection</html>"),
        () => {},
      ),
    ).rejects.toThrow("did not return a campaign stream");
  });
});

describe("Gemini cost evidence", () => {
  const pricing = JSON.stringify({
    model: {
      inputUsdPerMillion: 2,
      outputUsdPerMillion: 4,
      source: "https://example.test/rates",
    },
  });
  const usage = {
    inputTokens: 1000,
    outputTokens: 500,
    thinkingTokens: 250,
    totalTokens: 1750,
    cachedInputTokens: 0,
  };
  it("uses only configured model rates and includes reported thinking tokens", () => {
    expect(estimateAiCost("model", usage, pricing)?.usd).toBeCloseTo(0.005);
    expect(estimateAiCost("unknown", usage, pricing)).toBeNull();
    expect(estimateAiCost("model", usage, undefined)).toBeNull();
  });
  it("withholds estimates for cache or incomplete usage", () => {
    expect(
      estimateAiCost("model", { ...usage, cachedInputTokens: 100 }, pricing),
    ).toBeNull();
    expect(
      estimateAiCost("model", { ...usage, totalTokens: 2000 }, pricing),
    ).toBeNull();
    expect(
      estimateAiCost("model", { ...usage, outputTokens: null }, pricing),
    ).toBeNull();
  });
});
