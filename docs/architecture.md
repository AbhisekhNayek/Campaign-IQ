# System architecture

CampaignIQ runs one Next.js application. React clients hold draft configuration and transient evidence. App Router route handlers validate request bodies then invoke stateless TypeScript services. Each run carries the full evidence snapshot, preserving reproducibility without server session storage.

```mermaid
flowchart LR
  A[Marketing request] --> B[Request understanding] --> C[Evidence retrieval] --> D[Temporal validation] --> E[Reasoning engine] --> F[Campaign decision] --> G[Independent evaluator] --> H[Final plan]
  AI[Gemini semantic assistance] -. reviewed typed draft .-> B
  A -.-> T[Stage monitoring]
  E -.-> T
  G -.-> T
  H -.-> T
```

## Components

- `lib/model.ts` defines Zod input contracts and domain types. The HTTP boundary rejects unknown keys, invalid calendars, negative amounts and malformed records.
- `lib/engine.ts` filters evidence, aggregates metrics, applies constraints and solves the bounded allocation for a maximum outcome or minimum cost. Observed spend limits the projected scale unless the request provides an explicit justification.
- `lib/evaluator.ts` independently rebuilds eligible source sets, metrics, channel bounds, total spend and model consistency. A failed or insufficient-evidence gate prevents the verified label. Synthetic-origin warnings and skipped optional limits remain visible.
- `lib/pipeline.ts` emits actual stage transitions with timestamps, elapsed milliseconds, execution ID, evidence IDs, dataset fingerprint and engine version. Stage details contain structured data and validation outcomes.
- `lib/ai.ts` sends language and creative requests to Gemini. Interpretation produces a Zod-validated field patch that users review before execution. Image analysis accepts bounded PNG/JPEG input. Qualitative answers never enter the allocation calculation. The SDK timeout and abort signal bound waiting time. Successful calls expose model, duration and reported token counts. No pricing is configured and no AI cost is estimated.
- `components/workspace/state.tsx` owns the single-user session and device preferences. Only built-in dataset decisions can enter versioned history. Imported datasets and associated plans are session-only.

The landing preview computes the bundled example locally using the same pure engine and independent evaluator. Workspace counts reflect actual completed executions. Request IDs, durations and creation timestamps vary by execution. Allocation output is deterministic for a fixed normalized request, dataset and engine version.

