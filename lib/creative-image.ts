import "server-only";
import sharp from "sharp";
import type { Part } from "@google/genai";
import { HttpError } from "./http";
import { creativeMaxBytes } from "./ai-schema";

export async function prepareCreativeImage(image: {
  mime: string;
  data: string;
}): Promise<Part> {
  const bytes = Buffer.from(image.data, "base64");
  if (
    bytes.length > creativeMaxBytes ||
    bytes.toString("base64") !== image.data
  )
    throw new HttpError(
      400,
      "Image exceeds 700 KB or has invalid base64 encoding.",
    );
  const expected = image.mime === "image/png" ? "png" : "jpeg";
  const signature =
    expected === "png"
      ? bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
      : bytes.subarray(0, 3).toString("hex") === "ffd8ff";
  if (!signature)
    throw new HttpError(400, "Image data does not match declared format");
  try {
    const decoder = sharp(bytes, {
      failOn: "warning",
      limitInputPixels: 8_000_000,
    });
    const info = await decoder.metadata();
    if (
      info.format !== expected ||
      !info.width ||
      !info.height ||
      info.width * info.height > 8_000_000 ||
      (info.pages ?? 1) > 1
    )
      throw new Error("Unsupported image");
    const normalized = await decoder
      .autoOrient()
      .resize({
        width: 1600,
        height: 1600,
        fit: "inside",
        withoutEnlargement: true,
      })
      .flatten({ background: "#fff" })
      .jpeg({ quality: 85 })
      .toBuffer();
    return {
      inlineData: {
        mimeType: "image/jpeg",
        data: normalized.toString("base64"),
      },
    };
  } catch {
    throw new HttpError(
      400,
      "Upload a valid still PNG or JPEG under 8 megapixels.",
    );
  }
}
