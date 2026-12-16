# Deterministic reasoning model

Engine 2.0.0 emits `bounded-linear-v2` decisions. A plan reports integer allocations, unallocated budget, utilization and conditional outcome projections. The source records, independently recomputed checks and evidence fingerprint accompany the plan.

## Request and evidence

The request selects an outcome measure (conversions, clicks or revenue), an integer budget, currency, audience, decision cutoff and channel floors and caps. It can set maximum observed CPA and minimum observed ROAS for each funded channel. A positive `outcomeTarget` requests minimum-cost planning for the selected measure. Target conversions and clicks are event counts. Revenue targets use integer minor currency units for the request currency.

All dates and monetary inputs are validated. A record's report date must be no later than both the UTC decision date and the UTC availability date. Its availability instant must be at or before the decision cutoff, including timezone offsets and sub-millisecond precision. Unknown availability excludes the record. Delivery windows must be ordered and end by the report date. Campaign dates describe the planning horizon. They do not shift the evidence cutoff or normalize observed spending.

Eligible performance records belong to a selected channel, match the request currency and, when specified, its case-insensitive audience. Campaign reports, channel performance and delivery records can support allocations. Each eligible record must have positive spend and a known count or amount for the selected objective. Contextual records are retained for inspection. Negative, noninteger and out-of-range raw values are invalid. Duplicate source IDs are rejected. Imports must represent disjoint observations. Distinct IDs and source lineage cannot establish that two records cover different activity or that a third-party claim is true.

## Historical metrics

Within each channel, sum a field only if every eligible observation supplies a valid value for that field. Let S be pooled ad spend, I impressions, K clicks, C conversions and R attributed revenue. S and R use minor units of the same currency. m is contribution margin as a fraction of revenue, entered in basis points. One hundred percent is the default gross-revenue assumption. Ratios use a positive denominator and available operands. A zero numerator with a positive denominator yields zero. Missing values, invalid operands and zero denominators yield unavailable for the affected metric.

| Metric | Calculation | Unit and conditions |
| --- | --- | --- |
| CTR | 100 K / I | Percent, requires I > 0 |
| CPC | S / K | Minor units per click, requires K > 0 |
| CPM | 1,000 S / I | Minor units per 1,000 impressions, requires I > 0 |
| CPA | S / C | Minor units per conversion, requires C > 0 |
| ROAS | R / S | Revenue per unit of ad spend, requires S > 0 |
| Conversion rate | 100 C / K | Percent, requires K > 0 |
| Cost per outcome | S / Y | Minor units per attributed event for conversions or clicks, or spend per revenue unit for revenue. Requires Y > 0 |
| Break-even ROAS | 1 / m | Revenue per unit of ad spend. Requires observed spend and m > 0. At zero margin there is no finite positive-spend break-even ROAS |
| Break-even CPA | m R / C | Minor units per conversion, requires C > 0 and observed revenue |
| Budget utilization | 100 × allocated / requested | Percent, requires a positive requested budget |
| Unallocated budget | requested − allocated | Integer minor units |

These are ratios of totals. For example, pooled CPA weights individual CPA by conversion counts where those ratios are defined. Observations with zero conversions still contribute spend. Reporting systems can count multiple clicks per impression or conversions per click. Rate interpretation depends on the attribution and counting definitions of the source.

Break-even uses the equation contribution minus ad spend = m R − S. Margin excludes ad spend and should reflect variable costs. No fixed costs, taxes, FX conversions or revenue adjustments are inferred. Historical cost metrics and break-even values describe the selected evidence cohort.

## Allocation

For eligible channel i, let qᵢ = Yᵢ / Sᵢ, its exact observed outcome per minor unit. Choose integer allocations xᵢ with Lᵢ ≤ xᵢ ≤ Uᵢ. Each effective upper bound is the minimum of the requested channel cap, the total campaign budget and pooled observed channel spend. If the request supplies an extrapolation justification, the observed-spend cap is lifted and allocations above historical support produce a warning. This records a conditional projection. It provides no evidence of comparable response at higher spend.

Among plans with the same minimum cost, choose the maximum modeled outcome, then apply the rate-order tie rule. The planner rejects a positive floor on an ineligible channel, any floor beyond its effective cap, combined floors above budget and an empty eligible set. Maximum CPA and minimum ROAS govern historical eligibility. Their comparisons use exact cross-products. For decimal ROAS the canonical decimal representation of the validated request number defines the threshold.

| Mode | Optimization and constraints |
| --- | --- |
| Maximize conversions, clicks or revenue | Maximize Σ qᵢxᵢ under Σ xᵢ = B and all channel bounds. Insufficient eligible capacity is infeasible. |
| Maximize with unallocated budget allowed | Maximize the same objective under Σ xᵢ ≤ B. Among equal maximizing outcomes, minimize spend by declining discretionary units at zero rate. |
| Minimize cost for an outcome target T | Minimize Σ xᵢ under Σ xᵢ ≤ B and Σ qᵢxᵢ ≥ T. The budget is an upper limit and the plan reports unallocated funds. |

Reserve every floor first. Order remaining channel capacity by descending exact rate, breaking ties by the declared order of paid search, paid social, display, email and video. At any fixed feasible spend, shifting one discretionary minor unit from a lower-rate channel to an unsaturated higher-rate channel improves the objective. Therefore filling in this order maximizes the modeled outcome for that spend. For a minimum-cost request the solver traverses this nondecreasing outcome frontier until it first reaches T. Within the last positive-rate channel it assigns the ceiling of the exact remaining deficit divided by that channel's rate. If capacity or budget runs out before reaching T, the request is infeasible. This gives an integer optimum for the documented separable linear model. Sorting costs O(n log n) in the number of channels. The optimizer makes no per-cent search.

Rankings, target comparisons and rounding use exact BigInt fractions. The projected outcomes and presentation ratios in JSON are floating-point displays. Fractional conversions or clicks represent model expectations. The optional channel-order baseline uses the same eligibility and funding policy and is an illustrative comparison. Minimum-cost jobs omit that baseline.

## Forecast assumptions

Forecasts multiply planned spend by pooled observed rates. This assumes linear scaling, stationary costs and response, and independent channel contributions. The pooled spend cap limits scale to aggregate observed spend. It does not calibrate saturation, attribution overlap, seasonality or statistically validate transfer to a new planning horizon. Enter comparable records and use channel caps to reflect known spending limits. The observed-rate range applies each individual observed rate to the planned spend. It is descriptive and available only with two or more records. It carries no implied confidence or event guarantee.

## Independent verification

The evaluator rebuilds the eligible source set, historical rate, effective cap, projected outcome, provenance references and metrics from the supplied snapshot. It verifies channel bounds, budget conservation, utilization and objective consistency. Fixed-spend efficiency is verified by testing for a beneficial pairwise transfer. An equivalent transfer toward an earlier equally productive channel detects tie-break violations. For minimum cost, the verifier also checks the exact target and tests whether the best possible single-unit removal still meets it. At an efficient allocation, removing one unit from the lowest-rate discretionary capacity reaches the frontier for one less minor unit. With nonnegative rates, if that frontier misses T, every lower spend misses T as well.

The release gate rejects failed and insufficient-evidence checks. Synthetic-source and explicitly authorized extrapolation warnings remain visible. Older saved decisions can be opened with their original data and are marked for rerun under the current model.

