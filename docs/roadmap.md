# Competition roadmap

## Completed in the decision-integrity review

- [x] Trace the complete request-to-plan path across the eight stages.
- [x] Add failing examples for future delivery data, sub-millisecond cutoff leakage, nearly equal rational rates and deterministic ties.
- [x] Correct temporal eligibility, allocation verification and final plan release. Publish engine version 1.1.0.
- [x] Bind local history to the dataset digest and traces to their execution IDs. Read compatible version 1.0.0 decisions individually.
- [x] Ground interpreted amounts in text and convert currency using deterministic TypeScript.
- [x] Keep verification reports attached to their selected campaign. Apply eligibility checks consistently in import review and isolate scenario failures.

## Completed in the Execution Observatory

- [x] Visualize the eight-stage decision path, optional Gemini assistance and cross-stage monitoring in React Flow.
- [x] Inspect active and archived execution timelines, measured durations, evidence counts and evaluator checks.
- [x] Track interpretation and creative requests in the session. Support source-linked cost estimates for configured Gemini models.

## Pending, in priority order

1. **P0 for a shared deployment — authenticated access and quotas.** Establish operator or tenant identity, check access on every execution and apply per-identity request, concurrent-run and Gemini spend limits. Acceptance tests should cover unauthenticated access, cross-tenant isolation and quota exhaustion. Until then, run the competition demonstration locally or behind private access controls.
2. **P1 — live Gemini acceptance run.** With authorized credentials and a non-sensitive fixture, check a brief with explicit currency, a creative image and an ambiguous request. Record the selected model, latency, token usage, user review and provider failure behavior.
3. **P1 — immutable shared evidence and decision history.** Add tenant-scoped versioned evidence snapshots and retention controls once identities exist. Verify exact historical replay after replacing an active dataset. Keep explicit consent for persistence of imported material.
4. **P2 — strengthen evidence quality.** Introduce source-specific coverage identifiers to detect overlapping reports, document attribution windows, and validate the linear response assumption on held-out observations.

The implementation checklist and executed checks are in [implementation status](implementation-status.md). The current model and deployment boundary are documented in [reasoning](reasoning.md) and [deployment](deployment.md).

