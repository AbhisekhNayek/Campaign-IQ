# Development with Codex

CampaignIQ was built for the GeeksforGeeks Build with Codex competition. The project prompts set the product direction and acceptance criteria. Codex implemented features, reviewed the repository, drove browser tests and iterated on issues found during verification.

## Human direction and review

The human brief set the core requirements: keep numerical decisions deterministic, freeze the evidence at an explicit cutoff, validate the result independently, and make the demo runnable without credentials. It also specified the three synthetic cases, print and export behavior, and production-readiness checks.

The verification results below come from documented local runs and repository history. Maintainer acceptance should include the three demo cases, the meaning of the forecast assumptions, the scope of the evaluator, and approval of any live Gemini credentials or public deployment.

## Engineering decisions

| Decision | Rationale and evidence |
| --- | --- |
| **Keep money and ranking deterministic.** | The engine uses minor units and exact rational comparisons. Regression tests exercise nearly equal rates, tie order, infeasibility and bounded integer allocations. [Engine tests](../tests/optimization.test.ts) |
| **Use a distinct evaluator.** | The evaluator rebuilds eligible evidence and tests allocation properties independently. The Integrity Lab exposes these checks by applying deliberate edits to a temporary copy. [Evaluator](evaluator.md) |
| **Drive observability from execution events.** | The UI follows NDJSON from the actual pipeline. Tests open the graph while a run is in progress and verify its completed stage details. [Browser trace test](../e2e/observatory.spec.ts) |
| **Separate the demo from arbitrary input.** | Synthetic fixture commands use a dedicated public route. Local or private gateway modes authorize the general workspace API. [Access tests](../tests/production-boundaries.test.ts) |
| **Keep browser persistence opt-in.** | Imported evidence is held in the workspace session. The audit added default-off persistence and documented what can be stored when someone opts in. [Quality report](quality-report.md) |

## Debugging and verification

- The React Flow minimap initially rendered without the node shapes. Codex inspected the browser output, provided the controlled node dimensions required by the minimap and added a browser assertion for all ten shapes.
- The first production-readiness browser run caught an origin mismatch caused by the loopback bind address in Next.js. The guard now accounts for same-origin browser metadata when no canonical origin is configured. Configured origins still require an exact match. A boundary regression verifies both cases.
- The review deferred the dashboard chart, moved the landing preview calculation to the server, and paginated evidence. The build reports show Overview's first-load JavaScript fell from 261 kB to 155 kB. [Measured review](quality-report.md#performance)
- Codex ran lint, strict TypeScript, Vitest, the production build and Playwright, captured actual Chromium screenshots for the presentation, and recorded remaining limitations. [Verification record](quality-report.md#verification)

## Repository milestones

These are existing changes in the repository history.

| Commit | Recorded milestone |
| --- | --- |
| `a243707` | Initialize the project with Next.js, TypeScript and Vitest. |
| `0ec7968` | Enhance evaluation logic with new schemas and optimization functions. |
| `146bdad` | Add CampaignIQ signature features. |
| `ce41c31` | Add the interactive agent architecture. |
| `dddb98f` | Add the one-click interactive demonstration. |
| `8cd3a4e` | Review security, testing and production readiness. |

Live-provider acceptance, hosted workflow status, and shared private deployment validation are tracked separately from local checks. [Roadmap](roadmap.md)
