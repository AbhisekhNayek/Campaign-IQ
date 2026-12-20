# Independent evaluator

Every released campaign goes through [lib/evaluator.ts](../lib/evaluator.ts). The evaluator takes the request, the evidence snapshot, and a proposed plan. It rebuilds the expected values from those inputs and verifies the submitted allocation without calling the allocator. It shares the domain schemas, timestamp comparison and primitive fraction arithmetic.

## What is checked

| Check group | Evidence used |
| --- | --- |
| **Input and model** | Valid request, evidence and plan schemas, supported engine/model, and unique source identifiers. |
| **Budget and bounds** | Sum of all allocations, allocated and unallocated totals, utilization, allowed channels, floors and effective caps. |
| **Evidence and temporal eligibility** | Expected sources for each funded channel, valid availability, cutoff, provenance, currency and matching audience. |
| **Metrics and projections** | Pooled historical fields and rates, projected outcome for each allocation, descriptive range, and the total objective. |
| **Efficiency and tie order** | A search for a beneficial transfer between eligible channels, including canonical priority within equal rates. |
| **Minimum cost and optional spend** | Whether the exact outcome target is met, whether one less currency unit can still achieve it, and whether productive capacity was left unused under the applicable funding policy. |

If a funded channel has spend above its floor and another has spare capacity at a higher exact rate, a feasible one-unit transfer exposes a non-optimal plan. The minimum-cost check first verifies fixed-spend efficiency, then tests a one-unit removal from discretionary spend. Under the nonnegative bounded linear model, the optimum at the next-lower spend bounds every smaller budget.

## Interpret the report

Each check reports a name, status, expected value, actual value and explanation. **Failed** and **Insufficient evidence** prevent release. **Warning** surfaces conditions such as cited synthetic records or explicitly justified extrapolation. **Skipped** marks an optional check that the request did not activate.

Verification establishes consistency with the supplied evidence and documented model. It cannot establish that a source is factually true, that historical observations are disjoint, or that the forecast will come true.

## Exercise the gate

1. Open **Decision Integrity** in the public live demo or **Decision Integrity Lab** in the workspace.
2. Select an alteration such as exceeding the budget, modifying a metric, citing future evidence, switching to an ineligible channel, or clearing supporting references.
3. Evaluate the temporary copy. Compare its failed checks with the original report.

Workspace requests can also send a proposed plan directly to [`POST /api/evaluate`](api.md#planning-and-evaluation). Regression tests cover infeasible bounds, altered inputs, nearly equal rational rates, tie order and sub-millisecond evidence leakage. [Decision integrity regressions](../tests/decision-integrity.test.ts) · [Solver and evaluator tests](../tests/optimization.test.ts)
