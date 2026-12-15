# CampaignIQ engineering guide

Use strict TypeScript, Next.js App Router and the existing npm lockfile. Keep route handlers thin and all numerical decisions in pure TypeScript. Keep Gemini in server-only modules. Treat free text, evidence files and AI outputs as untrusted inputs.

## Changes to the engine

Update the public mathematical model and tests when a metric, objective or eligibility policy changes. Version the engine when semantics change. Keep money in integer minor units and preserve deterministic tie breaking. Reject infeasible budgets. Never replace a missing metric with a made-up estimate.

Keep evaluator computations independent of the allocator. Include a deliberately corrupted plan when changing a gate. Every source supporting an allocation must have a stable identifier, matching currency and defensible availability timestamp.

## UI and persistence

Reuse the shared workspace provider, typed API models and UI components. Keep uploaded data in session memory and credentials on the server. Clearly identify synthetic data. Use real stream events for progress and observed values for charts. Update storage validation or migrate the versioned key when changing saved decisions.

## Verification

Run lint, strict type checking, Vitest, the production build and Playwright before delivering changes. Playwright uses the production server. Follow the deployment guide for multi-user work.

