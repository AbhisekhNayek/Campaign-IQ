# Technical architecture

CampaignIQ uses Next.js App Router, React, TypeScript and Zod. A structured request and evidence snapshot cross the HTTP boundary together. The engine and evaluator use the snapshot directly, keeping the numerical path reproducible without a server session.

```mermaid
flowchart LR
    B["Brief or structured request"] --> Z["Validate and normalize"]
    G["Optional Gemini"] -. editable brief fields .-> Z
    Z --> E["Resolve evidence snapshot"] --> T["Apply temporal cutoff"]
    T --> O["TypeScript optimizer"] --> V["Independent evaluator"]
    V --> P["Verified plan and fingerprint"]
    V --> F["Structured failure"]
    O -. stage events .-> R["Execution Observatory"]
    V -. verification events .-> R
```

| Boundary | Implementation |
| --- | --- |
| **Evidence and time** | Require defensible availability and a compatible reporting period. Match currency, eligible channel and audience where specified. |
| **Numerical decisions** | Reserve required floors, rank remaining capacity by exact pooled outcome rate, and enforce effective caps. Minimum-cost planning stops at the first feasible outcome target. |
| **Verification** | Rebuild sources, rates, bounds and projections independently. Test whether a feasible transfer or lower spend would improve the plan under the documented model. |
| **Optional AI** | Server-only brief interpretation and qualitative PNG/JPEG review. Editable fields, bounded inputs, strict response schemas and a provider deadline. |
| **Observability** | NDJSON streams actual stage transitions, durations, validation findings and evidence references. React Flow renders the execution path. |
| **Public Vercel surface** | A bounded fixture API recomputes each result in its invocation. The demo uses neither a persistent server filesystem nor a cross-invocation result cache. Workspace and model-provider routes are blocked. |

The optimizer's exactness applies to its bounded linear model. Forecast validity depends on the quality, comparability and stability of the historical observations. [Full architecture](../docs/architecture.md) · [Reasoning engine](../docs/reasoning-engine.md) · [API](../docs/api.md)
