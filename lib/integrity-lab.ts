import { amount, channels, maxEvidenceRows, type Result } from "./model";

export const labCases = [
  {
    id: "budget",
    label: "Increase spending beyond the budget",
    description:
      "Increase a channel’s spend and let the verifier recompute the campaign total.",
  },
  {
    id: "metric",
    label: "Modify a calculated metric",
    description: "Change observed CPA while keeping the source records intact.",
  },
  {
    id: "future",
    label: "Add future evidence",
    description:
      "Replace a cited source with a synthetic test record available after the decision cutoff.",
  },
  {
    id: "channel",
    label: "Allocate to an ineligible channel",
    description:
      "Move a funded allocation to a channel outside the request’s eligibility rules.",
  },
  {
    id: "missing",
    label: "Remove supporting evidence",
    description: "Clear the citations backing a funded channel.",
  },
] as const;

export type LabCase = (typeof labCases)[number]["id"];
export function makeTrial(
  original: Pick<Result, "plan" | "evidence" | "request">,
  kind: LabCase,
) {
  const plan = structuredClone(original.plan),
    evidence = structuredClone(original.evidence);
  const line =
    plan.allocations.find((row) => row.amount > 0 && row.refs.length) ??
    plan.allocations[0];
  if (!line) throw new Error("Choose a decision with a channel allocation.");
  let description: string;
  switch (kind) {
    case "budget": {
      const extra =
        original.request.budget -
        plan.allocations.reduce((sum, row) => sum + row.amount, 0) +
        1;
      const originalAmount = line.amount;
      // Individual rows remain schema-valid so the independent budget check sees the overrun.
      const rowLimit = amount.maxValue ?? Number.MAX_SAFE_INTEGER;
      let increase = extra;
      for (const row of [
        line,
        ...plan.allocations.filter((row) => row !== line),
      ]) {
        const addition = Math.min(increase, rowLimit - row.amount);
        row.amount += addition;
        increase -= addition;
      }
      if (increase > 0)
        throw new Error(
          "This plan uses the schema’s maximum spend on every line. Choose a smaller decision.",
        );
      description =
        "Added " +
        extra +
        " minor units across channel rows, leaving the reported total unchanged. " +
        line.channel +
        " previously held " +
        originalAmount +
        " minor units.";
      break;
    }
    case "metric": {
      const previous = line.metrics.cpa;
      line.metrics.cpa = (previous ?? 0) + 1;
      description =
        line.channel +
        " observed CPA changed from " +
        (previous ?? "unavailable") +
        " to " +
        line.metrics.cpa +
        " minor units per conversion.";
      break;
    }
    case "future": {
      const source = evidence.find((row) => row.id === line.refs[0]);
      if (!source)
        throw new Error("Choose a plan with cited performance evidence.");
      const date = new Date(
        Date.parse(original.request.asOf) + 86400000,
      ).toISOString();
      if (date.length !== 24)
        throw new Error(
          "The decision date is too late to create a future-dated trial.",
        );
      let id = "LAB-FUTURE";
      for (let suffix = 1; evidence.some((row) => row.id === id); suffix++)
        id = "LAB-FUTURE-" + suffix;
      const future = {
        ...source,
        id,
        availableAt: date,
        source: "Integrity lab test record",
        provenance: "Hypothetical future publication in a temporary lab copy",
        synthetic: true,
      };
      if (evidence.length === maxEvidenceRows)
        evidence[evidence.indexOf(source)] = future;
      else evidence.push(future);
      line.refs[0] = id;
      description =
        id + " was cited as a hypothetical publication at " + date + ".";
      break;
    }
    case "channel": {
      const available = channels.find(
        (channel) =>
          !original.request.rules.some((rule) => rule.channel === channel),
      );
      if (!available)
        throw new Error(
          "This request selects every channel. Choose a plan with an excluded channel.",
        );
      description =
        "Moved " +
        line.amount +
        " minor units from " +
        line.channel +
        " to " +
        available +
        ".";
      line.channel = available;
      break;
    }
    case "missing": {
      description =
        "Removed " +
        line.refs.length +
        " evidence citations from " +
        line.channel +
        ".";
      line.refs = [];
      break;
    }
  }
  return {
    description,
    input: { request: structuredClone(original.request), evidence, plan },
  };
}
