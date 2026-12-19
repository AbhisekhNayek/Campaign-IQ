import { type Campaign, type Evidence, type Result } from "./model";
import { runCampaign } from "./pipeline";
import { failure } from "./http";
import { reviewEvidence, temporalReason } from "./engine";

export type ScenarioRun =
  | { result: Result; error?: never }
  | { result?: never; error: { message: string; status: number } };
export async function runScenario(
  request: Campaign,
  evidence: Evidence[],
): Promise<ScenarioRun> {
  try {
    return { result: await runCampaign({ request, evidence }) };
  } catch (error) {
    return await failure(error).json();
  }
}

export type TemporalComparison = Awaited<ReturnType<typeof compareCutoffs>>;
export async function compareCutoffs(
  request: Campaign,
  evidence: Evidence[],
  cutoffs: [string, string],
) {
  const snapshots = await Promise.all(
    cutoffs.map(async (asOf) => {
      const config = { ...request, asOf };
      const rows = reviewEvidence(config, evidence);
      const outcome = await runScenario(config, evidence);
      return {
        asOf,
        evidence: evidence.map((row, index) => ({
          id: row.id,
          channel: row.channel,
          availableAt: row.availableAt,
          temporalReason: temporalReason(row, asOf),
          reason: rows[index].reason,
        })),
        result: outcome.result
          ? {
              request: outcome.result.request,
              plan: outcome.result.plan,
              evaluation: outcome.result.evaluation,
            }
          : null,
        error: outcome.error ?? null,
      };
    }),
  );
  const earlier = new Map(
    snapshots[0].evidence.map((row) => [row.id, row.temporalReason]),
  );
  const newlyAvailable = snapshots[1].evidence
    .filter((row) => !!earlier.get(row.id) && row.temporalReason === null)
    .map((row) => row.id);
  return { snapshots, newlyAvailable };
}
