# Reasoning engine

CampaignIQ's engine 2.0.0 emits `bounded-linear-v2` decisions. It supports conversions, clicks and attributed revenue, using an evidence snapshot and an explicit decision cutoff. The implementation is in [lib/engine.ts](../lib/engine.ts). [Full metric formulas and units](reasoning.md)

## Select the historical signal

1. Compare the report date and availability timestamp with the decision cutoff, including timestamp precision below one millisecond when provided. A delivery record also has to end within its declared reporting period.
2. Match the request currency, selected channel and audience when specified. Contextual records may inform inspection. Positive observed spend and a known objective value are required for an allocation rate.
3. Pool each eligible metric across its observations. CPA uses pooled spend divided by pooled conversions, and ROAS uses pooled attributed revenue divided by pooled spend. Missing values and invalid denominators remain unavailable.
4. Apply the historical CPA and ROAS eligibility thresholds when supplied. Apply the requested spend floor and cap to each remaining channel.

## Solve in integer currency units

For a channel with observed outcome `Y` and observed spend `S`, the model assigns the per-minor-unit rate `q = Y / S`. An allocation of `x` minor units projects `q × x`. The default effective cap is the least of the configured channel maximum, the campaign budget, and eligible pooled spend. An explicit extrapolation justification can lift the historical cap and results in a warning where the allocation exceeds it.

| Planning mode | Objective and funding rule |
| --- | --- |
| **Full-budget maximization** | Maximize the projected objective under the channel bounds and spend the full budget. |
| **Up-to-budget maximization** | Fund productive capacity up to the budget. Leave budget unallocated when productive capacity is exhausted. Required floors still apply. |
| **Minimum cost** | Reach the requested integer outcome target at the lowest spend within the budget and channel bounds. Revenue targets use minor units. |

The solver reserves floors, then orders remaining capacity by descending exact rate. It compares rates and targets with BigInt fractions. The declared channel order resolves exact ties. For any feasible fixed spend, replacing a discretionary unit in a lower-rate channel with one in a higher-rate channel improves the modeled objective. Filling capacity in rate order therefore constructs the optimal outcome frontier for this bounded linear model.

Minimum-cost planning traverses that frontier until it reaches the target. In the final positive-rate channel, the solver rounds the required spend up to an integer number of minor units. It reports infeasibility if budget or capacity runs out. Projected outputs in JSON are floating-point display values. Money allocations stay integer.

## Reproduce and interpret a result

The Growth Campaign fixture allocates ₹100,000 across four channels using observations available at the June 30, 2026 cutoff. To inspect the exact source references and see what changes at another budget, run [the guided demo](demo-guide.md).

The model assumes stationary outcome rates, linear response and independent channel contributions. Its descriptive range applies the individual observed rates to a proposed allocation where at least two rates are available. Statistical confidence, causal lift, currency conversion and saturation require different evidence or models.

The independent evaluator tests the released allocation against equivalent mathematical properties. [Evaluator checklist](evaluator.md)
