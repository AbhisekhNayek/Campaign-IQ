import { afterEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { POST as analyze } from "../app/api/ai/analyze-creative/route";
const provider = vi.hoisted(() => vi.fn());
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent: provider };
  },
}));
const observations = {
  visualMessaging: "The product is the focal point.",
  readability: "The headline has strong contrast.",
  callToAction: "The primary action is visible but uses generic copy.",
  audienceRelevance: "The copy addresses the stated audience.",
  brandConsistency: "The typography follows the supplied reference.",
  comparison: "The alternate layout gives the action more space.",
};
function req(value: unknown) {
  return new Request("http://localhost/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(value),
  });
}
async function image() {
  const data = await sharp({
    create: { width: 32, height: 32, channels: 3, background: "white" },
  })
    .png()
    .toBuffer();
  return { mime: "image/png", data: data.toString("base64") };
}
afterEach(() => {
  vi.unstubAllEnvs();
  provider.mockReset();
});

describe("multimodal creative review", () => {
  it("sends two safely decoded variants and returns validated qualitative observations", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-only");
    provider.mockResolvedValue({ text: JSON.stringify(observations) });
    const response = await analyze(
      req({
        image: await image(),
        variantB: await image(),
        audience: "New buyers",
        brandReference: "Bold headlines",
      }),
    );
    expect(response.status).toBe(200);
    expect((await response.json()).result).toEqual(observations);
    const parts = provider.mock.calls[0][0].contents[0].parts;
    expect(
      parts.filter(
        (part: { inlineData?: { mimeType: string } }) =>
          part.inlineData?.mimeType === "image/jpeg",
      ),
    ).toHaveLength(2);
  });
  it("withholds brand and A/B opinions when references or a second variant are absent", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-only");
    provider.mockResolvedValue({ text: JSON.stringify(observations) });
    const response = await analyze(req({ image: await image() }));
    expect((await response.json()).result).toMatchObject({
      brandConsistency: null,
      audienceRelevance: null,
      comparison: null,
    });
  });
  it("rejects performance claims from the provider", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-only");
    provider.mockResolvedValue({
      text: JSON.stringify({
        ...observations,
        comparison: "Variant B will drive 15% higher conversions.",
      }),
    });
    expect(
      (await analyze(req({ image: await image(), variantB: await image() })))
        .status,
    ).toBe(502);
  });
  it("rejects truncated and mislabelled uploads before Gemini", async () => {
    const valid = await image();
    const truncated = {
      ...valid,
      data: Buffer.from(valid.data, "base64")
        .subarray(0, 20)
        .toString("base64"),
    };
    expect((await analyze(req({ image: truncated }))).status).toBe(400);
    expect(
      (await analyze(req({ image: { ...valid, mime: "image/jpeg" } }))).status,
    ).toBe(400);
    expect((await analyze(req({ variantB: valid }))).status).toBe(400);
    expect(provider).not.toHaveBeenCalled();
  });
  it("returns a recoverable provider error if Gemini is unconfigured", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    expect((await analyze(req({ image: await image() }))).status).toBe(503);
  });
});
