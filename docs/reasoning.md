# Allocation model and metric definitions

## Evidence set

Fix an objective, currency, audience and decision timestamp. Keep records with a report date no later than the UTC decision date, availability no later than the decision instant and a report date no later than the UTC availability date. Missing availability excludes a row. Filter to selected channels and matching currency. A nonempty audience must match the record audience after trimming and case normalization. A blank audience accepts all audiences.

Performance observations must be campaign reports, delivery records or channel performance records. They need positive spend and the selected objective count or revenue. Context records remain inspectable. The same observation must not be imported twice under different IDs. Source IDs can establish identity, but cannot establish that two differently named reports cover disjoint activity.

## Metrics

Let S represent total spend in minor currency units, I impressions, K clicks, C conversions and R revenue in minor units. Pool by summing the complete eligible records in each channel. For a field with any missing value its aggregate is unavailable. Division by zero and missing operands return null. Counts represent recorded events and may be zero.

| Metric | Formula and units |
| --- | --- |
| Impressions, clicks, conversions | Sum of the corresponding observed count |
| CTR | 100 K / I, percent |
| CPC | S / K, minor units per click |
| CPM | 1000 S / I, minor units per 1,000 impressions |
| CPA | S / C, minor units per conversion |
| ROAS | R / S, revenue per unit of ad spend |
| Conversion rate | 100 C / K, percent |
| Cost per outcome | S / Y with Y equal to C, K or R. Revenue optimization expresses this as a spend-to-revenue ratio |
| Ad-spend break-even CPA | R / C, minor units per conversion. Assumes each conversion contributes its full observed revenue toward ad spend and excludes other costs |
| Ad-spend break-even ROAS | R = S implies ROAS = 1 for positive spend, assuming 100% contribution margin and no other costs |

Rates use pooled numerators and denominators, yielding denominator-weighted comparisons. Never average individual CTR or CPA percentages without accounting for their denominators. Observed metrics are distinct from estimated campaign outcomes. Money inputs and allocations use integers. Unit costs and expected values may be fractional.

## Optimization

For eligible channel i use the observed outcome rate qᵢ = Yᵢ / Sᵢ. Choose integer spend xᵢ maximizing Σ qᵢ xᵢ, subject to Σ xᵢ = B and Lᵢ ≤ xᵢ ≤ Uᵢ. An absent cap is bounded by B. Max CPA and min ROAS are channel-level historical eligibility conditions. Missing evidence for an active threshold excludes the channel. An excluded channel with a positive floor makes the problem infeasible.

Reserve every floor first, then assign remaining minor units to channels in descending qᵢ until their caps are reached. Rational rate comparisons use cross-products in BigInt. Equal rates follow the declared channel order. If one unit can move from a lower-rate discretionary allocation to a higher-rate unsaturated channel, the objective increases. When no such transfer remains the solution maximizes this specific separable linear model. Equal-rate optima may exist. The guarantee only applies to this stated objective and constraint set.

The campaign fully allocates its requested budget. Floors above the budget and combined eligible caps below the budget are infeasible. Full funding makes comparisons across scenarios explicit. The feasible baseline uses the fixed channel order after floors and is labeled separately.

## Estimates and limitations

Expected outcomes equal xᵢ times the observed rate. With at least two eligible records, the observed-rate range reports outcomes at the lowest and highest individual source rates. This descriptive range carries no implied probability. No targeting, seasonality or creative multipliers are fitted or invented. Campaign dates record the intended flight. The as-of timestamp governs source availability. Historical response may change with spend, auction price, channel overlap or audience saturation. Small samples and observational reports do not supply causal uplift or calibrated uncertainty intervals. Revenue is gross attributed revenue. Profit-based break-even requires additional cost and margin data.

