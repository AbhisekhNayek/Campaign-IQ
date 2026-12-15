import { describe, expect, it } from "vitest";
import { serializeSvgPoint } from "../lib/engine-figure-geometry";

describe("engine figure geometry", () => {
  it("serializes coordinates at a fixed precision", () => {
    expect(serializeSvgPoint([285.6818181818182, 175.04545454545456])).toBe(
      "285.6818,175.0455",
    );
  });
});
