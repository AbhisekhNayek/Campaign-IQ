# Architecture

CampaignIQ runs as one Next.js App Router application. The workspace owns drafts and imported evidence in browser memory. Route handlers accept a request and its evidence snapshot, then call bounded, stateless TypeScript services. There is no separate backend or server-side campaign database.

```mermaid
flowchart TD
    subgraph Client["React workspace or public demo"]
        Input["Structured campaign fields"]
        Brief["Optional brief or creative"]
        View["Campaign plan and Execution Observatory"]
    end
    Brief --> AI["Server-side Gemini adapter"]
    AI -. editable draft fields .-> Input
    AI -. qualitative feedback .-> View
    Input --> API["App Router access and Zod validation"]
    API --> Source["Resolve the submitted snapshot or public fixture"]
    Source --> Time["Apply as-of eligibility"]
    Time --> Solve["Deterministic TypeScript optimizer"]
    Solve --> Verify["Independent evaluator"]
    Verify --> Release["Release a verified plan"]
    Verify --> Fail["Return a structured failure"]
    Release --> View
    Fail --> View
    Solve -. observed stage events .-> View
```

## Execution pipeline

| Stage | Responsibility |
| --- | --- |
| **Marketing request** | Record the structured request, currency and budget at the run boundary. |
| **Request understanding** | Validate and normalize fields, objectives, channel limits and optional performance thresholds. |
| **Evidence retrieval** | Bind the supplied evidence snapshot to the execution. Public demo commands resolve a bundled fixture server-side. |
| **Temporal validation** | Compare UTC decision and publication instants. Record exclusions before eligible performance data enter the optimizer. |
| **Reasoning engine** | Pool historical metrics and solve the bounded linear allocation in minor units. |
| **Campaign decision** | Assemble the proposed plan, evidence references and applicable channel-order baseline. |
| **Independent evaluator** | Rebuild source eligibility and check metrics, bounds, conservation, objective and model efficiency. |
| **Final campaign plan** | Release the verified result and fingerprint, or record a verification failure. |

Campaign Studio and the Execution Observatory consume the same NDJSON stage events. A trace includes the execution ID, stage status, UTC start and end timestamps, monotonic offsets, measured durations, evidence IDs and structured validation results. Failed executions retain blocked stages. The dashboard can show active executions and archived traces. [Stream contract](api.md#streaming-and-failures)

## Gemini and the numerical boundary

| Gemini adapter | Deterministic TypeScript |
| --- | --- |
| Extract editable brief fields and preserve numeric text for server normalization. | Convert validated amounts to minor units and validate the final structured request. |
| Produce qualitative image and creative comparisons from bounded uploads. | Enforce timestamp eligibility, provenance, currency and channel constraints. |
| Record model, latency and provider-reported usage when available. | Aggregate observed metrics, allocate budget, evaluate the plan and fingerprint its output. |

Provider calls have a deadline and schema-checked replies. Pricing estimates are optional, require configured rates, and use supported reported token categories. Creative analysis stays outside the performance ledger. A structured campaign can execute with Gemini disabled.

## Modules and trust boundaries

| Module | Role |
| --- | --- |
| [Domain contracts](../lib/model.ts) and [HTTP decoding](../lib/http.ts) | Zod schemas, bounded UTF-8 JSON input and structured failures. |
| [Access and quotas](../lib/api-access.ts) | Workspace access modes, browser origin checks, and process-level request and concurrency limits. |
| [Engine](../lib/engine.ts) and [fraction helpers](../lib/optimization.ts) | Historical rates, business constraints and exact allocation comparisons. |
| [Evaluator](../lib/evaluator.ts) | Independent reconstruction and release checks. |
| [Pipeline](../lib/pipeline.ts) and [stream adapter](../lib/stream-response.ts) | Stage transitions and terminal API results. |
| [Gemini adapter](../lib/ai.ts) and [image preparation](../lib/creative-image.ts) | Server-held credentials, parsing, bounded image decoding, and qualitative use. |
| [Public demo API](../app/api/demo/route.ts) | Resolves synthetic cases and recomputes plans and baselines within each invocation. |
| [Workspace state](../components/workspace/state.tsx) | Session drafts, imports, execution state, and opt-in browser history for bundled-ledger decisions. |

Production defaults to the public fixture API. Vercel deployments use demo mode when their system environment identifies the platform. Workspace routes accept arbitrary evidence in local mode or through a private authentication gateway on a separate host. API responses use `Cache-Control: private, no-store`. [Deployment and data handling](deployment.md)

## Reproducibility

The decision fingerprint covers normalized request fields, the evidence digest, engine version, optimization configuration, and the deterministic plan and baseline. Execution IDs, timing and AI commentary stay outside the output digest. Replay runs the resolved evidence and request again and checks both the newly computed fingerprint and the supplied original plan. Digests support content comparison. Author identity and source authenticity require separate controls. [Replay API](api.md#planning-and-evaluation)
