import { createHash } from "node:crypto";
import { channels, requestSchema, type Campaign, type Plan } from "./model";
import { type DecisionFingerprint } from "./reproducibility";

function canonical(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value !== null && typeof value === "object") {
    return (
      "{" +
      Object.entries(value)
        .filter(([, item]) => item !== undefined)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([key, item]) => JSON.stringify(key) + ":" + canonical(item))
        .join(",") +
      "}"
    );
  }
  return JSON.stringify(value);
}
const digest = (value: unknown) =>
  createHash("sha256").update(canonical(value)).digest("hex");

function normalize(request: Campaign) {
  const r = requestSchema.parse(request);
  const instant = new Date(r.asOf).toISOString();
  const fraction = (/\.(\d+)/.exec(r.asOf)?.[1] ?? "").slice(3);
  const precise = instant.slice(0, -1) + fraction;
  return {
    ...r,
    audience: r.audience.toLowerCase(),
    asOf: precise.replace(/0+$/, "").replace(/\.$/, "") + "Z",
    rules: [...r.rules].sort(
      (a, b) => channels.indexOf(a.channel) - channels.indexOf(b.channel),
    ),
    allowUnallocated:
      r.outcomeTarget === undefined && r.allowUnallocated === true,
    contributionMarginBps: r.contributionMarginBps ?? 10000,
  };
}

export function decisionFingerprint(
  request: Campaign,
  evidence: string,
  engineVersion: string,
  plan: Plan,
  alternative: Plan | null,
): DecisionFingerprint {
  const normalized = normalize(request);
  const metadata: Omit<DecisionFingerprint, "decision"> = {
    format: "ciq-decision-v1",
    engineVersion,
    evidence,
    inputs: digest(normalized),
    configuration: {
      model: plan.model,
      funding:
        normalized.outcomeTarget !== undefined
          ? "minimum-cost"
          : normalized.allowUnallocated
            ? "up-to-budget"
            : "full",
      extrapolation: !!normalized.extrapolationReason,
    },
    output: digest({ plan, alternative }),
  };
  return { ...metadata, decision: digest(metadata) };
}

export function compareReplay(
  saved: DecisionFingerprint,
  replayed: DecisionFingerprint,
  original: { plan: Plan; alternative: Plan | null },
) {
  const checks = {
    originalOutput: digest(original) === saved.output,
    engine: saved.engineVersion === replayed.engineVersion,
    evidence: saved.evidence === replayed.evidence,
    inputs: saved.inputs === replayed.inputs,
    configuration:
      digest(saved.configuration) === digest(replayed.configuration),
    output: saved.output === replayed.output,
    decision: saved.decision === replayed.decision,
  };
  return { matched: Object.values(checks).every(Boolean), checks, replayed };
}
