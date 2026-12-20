# Codex usage

The human brief supplied the product direction, decision boundaries and demo acceptance criteria. Codex helped implement, inspect, test and document the system with those requirements.

| Work | Evidence |
| --- | --- |
| Deterministic engine and evaluator | Exact-rate, infeasibility, near-tie, conservation and temporal regression tests. [Optimization tests](../tests/optimization.test.ts) |
| Inspectable workflow | Live pipeline instrumentation, React Flow graph, minimap debugging and browser coverage of an active run. [Observatory browser test](../e2e/observatory.spec.ts) |
| Competition demonstration | Synthetic cases, guided tour, comparison, temporary alterations, report export and print. [Demo browser tests](../e2e/live-demo.spec.ts) |
| Release engineering | Public API separation, Node and Vercel configuration, independent fixture recomputation, HTML/gateway error recovery, and keyboard and mobile verification. [Boundary tests](../tests/production-boundaries.test.ts) |
| Repository presentation | Playwright captures from the built application, architecture and API documentation, and a recorded local verification history. [Development record](../docs/codex-development.md) |

Human review remains responsible for the campaign inputs, extrapolation assumptions, publication of the release and use of any real data or provider credentials.
