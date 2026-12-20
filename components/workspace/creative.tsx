"use client";
import { useRef, useState } from "react";
import { Image as ImageIcon, ScanEye } from "lucide-react";
import {
  creativeDimensions,
  creativeMaxBytes,
  type CreativeReview,
} from "@/lib/ai-schema";
import { errText, post } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Field, ErrorBox } from "./common";
import { useWorkspace, type AICall } from "./state";

async function encode(file: File | null) {
  if (!file) return undefined;
  if (!["image/png", "image/jpeg"].includes(file.type))
    throw new Error("Choose a PNG or JPEG file.");
  if (file.size > creativeMaxBytes)
    throw new Error("Each image must be 700 KB or smaller.");
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(new Error("The image could not be read."));
    reader.readAsDataURL(file);
  });
  return { mime: file.type, data };
}

export function Creative() {
  const { recordAiCall } = useWorkspace();
  const [text, setText] = useState("");
  const [audience, setAudience] = useState("");
  const [brandReference, setBrand] = useState("");
  const [a, setA] = useState<File | null>(null),
    [b, setB] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const reviewing = useRef(false);
  const [review, setReview] = useState<{
    result: CreativeReview;
    call: AICall;
  } | null>(null);
  async function run() {
    if (reviewing.current) return;
    reviewing.current = true;
    setBusy(true);
    setReview(null);
    setError("");
    try {
      if (b && !a)
        throw new Error("Upload Variant A before comparing Variant B.");
      const [image, variantB] = await Promise.all([encode(a), encode(b)]);
      setReview(
        await post<typeof review>(
          "ai/analyze-creative",
          {
            text,
            audience,
            brandReference,
            image,
            variantB,
          },
          recordAiCall,
        ),
      );
    } catch (error) {
      setError(errText(error));
    } finally {
      reviewing.current = false;
      setBusy(false);
    }
  }
  function clearReview() {
    setReview(null);
    setError("");
  }
  return (
    <section className="panel" id="creative-intelligence">
      <div className="panel-head">
        <h2>
          <ImageIcon size={17} /> Creative intelligence
        </h2>
        <span className="pill">Qualitative · Gemini</span>
      </div>
      <form
        className="panel-pad stack"
        aria-busy={busy}
        onSubmit={(event) => {
          event.preventDefault();
          void run();
        }}
      >
        <p className="muted">
          Inspect messaging and legibility for one ad or compare two variants.
          Gemini receives your submitted images and context for this analysis.
          Observations stay outside verified performance metrics and
          allocations.
        </p>
        <fieldset className="stack" disabled={busy}>
          <div className="form-grid">
            <Field label="Variant A image">
              <input
                type="file"
                accept="image/png,image/jpeg"
                onChange={(event) => {
                  setA(event.target.files?.[0] ?? null);
                  clearReview();
                }}
              />
            </Field>
            <Field label="Variant B image (optional)">
              <input
                type="file"
                accept="image/png,image/jpeg"
                onChange={(event) => {
                  setB(event.target.files?.[0] ?? null);
                  clearReview();
                }}
              />
            </Field>
          </div>
          <small>PNG or JPEG · up to 700 KB and 8 megapixels per image.</small>
          <Field label="Creative brief (optional with image)">
            <textarea
              rows={2}
              maxLength={4000}
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                clearReview();
              }}
            />
          </Field>
          <div className="form-grid">
            <Field label="Intended audience (optional)">
              <textarea
                rows={2}
                maxLength={600}
                value={audience}
                onChange={(event) => {
                  setAudience(event.target.value);
                  clearReview();
                }}
              />
            </Field>
            <Field label="Brand reference (optional)">
              <textarea
                rows={2}
                maxLength={1500}
                value={brandReference}
                onChange={(event) => {
                  setBrand(event.target.value);
                  clearReview();
                }}
              />
            </Field>
          </div>
        </fieldset>
        <Button disabled={busy || (!text.trim() && !a && !b)}>
          <ScanEye size={15} />
          {busy ? "Reviewing creative…" : "Analyze with Gemini"}
        </Button>
        <ErrorBox message={error} />
        {review && (
          <div className="stack" aria-live="polite">
            <h3>Qualitative creative observations</h3>
            <dl className="creative-observations">
              {creativeDimensions.map(([key, label]) => (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>
                    {review.result[key] ??
                      (key === "comparison"
                        ? "Requires two images."
                        : key === "brandConsistency"
                          ? "Requires a brand reference."
                          : "Requires an intended audience.")}
                  </dd>
                </div>
              ))}
            </dl>
            <small>
              {review.call.model} · Visual observations do not establish
              measured conversions, ROI or an A/B winner.
            </small>
          </div>
        )}
      </form>
    </section>
  );
}
