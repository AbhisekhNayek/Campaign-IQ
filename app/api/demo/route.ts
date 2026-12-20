import { z } from "zod";
import { guarded } from "@/lib/api-access";
import { body } from "@/lib/http";
import { labCases, makeTrial } from "@/lib/integrity-lab";
import {
  demoCases,
  demoLaterCutoff,
  liveDemoInput,
  type DemoCase,
} from "@/lib/live-demo";
import { amount, type Result } from "@/lib/model";
import { compareCutoffs, runScenario } from "@/lib/scenarios";
import { runCampaign } from "@/lib/pipeline";
import { evaluate } from "@/lib/evaluator";
import { campaignResponse } from "@/lib/stream-response";

const demoCase = z.enum(demoCases.map((item) => item.id));
const command = z.discriminatedUnion("operation", [
  z.strictObject({ operation: z.literal("run"), caseId: demoCase }),
  z.strictObject({
    operation: z.literal("scenario"),
    caseId: demoCase,
    budget: amount.positive(),
  }),
  z.strictObject({
    operation: z.literal("timeline"),
    caseId: z.literal("temporal"),
  }),
  z.strictObject({
    operation: z.literal("trial"),
    caseId: demoCase,
    kind: z.enum(labCases.map((item) => item.id)),
  }),
]);

// At most three trusted fixture baselines. Private input stays out of the cache.
const baselines = new Map<
  DemoCase,
  Promise<Pick<Result, "plan" | "evidence" | "request" | "evaluation">>
>();
function baseline(caseId: DemoCase) {
  const existing = baselines.get(caseId);
  if (existing) return existing;
  const pending = runCampaign(liveDemoInput(caseId))
    .then(({ plan, evidence, request, evaluation }) => ({
      plan,
      evidence,
      request,
      evaluation,
    }))
    .catch((error: unknown) => {
      baselines.delete(caseId);
      throw error;
    });
  baselines.set(caseId, pending);
  return pending;
}

export function POST(req: Request) {
  return guarded(
    req,
    "demo",
    async (release) => {
      const action = await body(req, command, 4096);
      const input = liveDemoInput(action.caseId);
      if (action.operation === "run")
        return campaignResponse(req, input, release);
      if (action.operation === "timeline") {
        return Response.json(
          await compareCutoffs(input.request, input.evidence, [
            input.request.asOf,
            demoLaterCutoff,
          ]),
        );
      }
      if (action.operation === "scenario") {
        const original = baseline(action.caseId).then(
          ({ plan, request, evaluation }) => ({
            result: { plan, request, evaluation },
          }),
        );
        const changed =
          action.budget === input.request.budget
            ? original
            : runScenario(
                { ...input.request, budget: action.budget },
                input.evidence,
              ).then((outcome) => {
                if (!outcome.result) return outcome;
                const { plan, request, evaluation } = outcome.result;
                return { result: { plan, request, evaluation } };
              });
        return Response.json({
          scenarios: await Promise.all([original, changed]),
        });
      }
      const trial = makeTrial(await baseline(action.caseId), action.kind);
      return Response.json({
        description: trial.description,
        evaluation: evaluate(
          trial.input.request,
          trial.input.evidence,
          trial.input.plan,
        ),
      });
    },
    true,
  );
}
