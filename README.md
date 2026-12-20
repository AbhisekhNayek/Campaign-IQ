# CampaignIQ

CampaignIQ turns a marketing brief or structured request into a constrained budget allocation. Each plan includes its source records, independent numerical checks, a feasible reference allocation and a stage-by-stage execution trace.

## Local development

Use Node.js 22 and npm. In the project directory run:

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Choose **Try Live Demo** for the guided synthetic cases or open Campaign Studio for the editable workspace. The workspace starts with synthetic USD evidence and a June 30, 2026 cutoff. Overview fills after the first decision.

To enable Gemini in PowerShell, run `Copy-Item .env.example .env.local`, set `GEMINI_API_KEY` in the new file and restart Next.js. `GEMINI_MODEL` selects an SDK-compatible text/image model. The key stays on the server. Leave it empty for fully deterministic structured execution. An interpreted brief is an editable draft. Review retained defaults and inferred fields before running it.

Set `CAMPAIGNIQ_GITHUB_URL` to the repository’s HTTPS GitHub URL before building to show it in the public navigation and footer.

## Workspace

| Page | Function |
| --- | --- |
| Overview | Currency-specific budget totals, channel distributions, decision history and execution activity |
| Campaign Studio | Structured or natural-language requests, evidence selection, execution and seven result views |
| Campaign History | Search, filter, sort, reopen, duplicate, delete and export |
| Scenario Simulator | Compare two to five configurations against the same evidence |
| Evidence Explorer | Search records, inspect provenance, import JSON/CSV and analyze creative or A/B observations |
| Agent Workflow | Inspect the eight-stage pipeline, assistance branch and monitoring events |
| Independent Evaluator | Recompute checks and export expected and actual values |
| Temporal Time Machine | Compare eligibility, allocations and verification across two cutoffs |
| Decision Integrity Lab | Verify deliberate alterations to a temporary copy of a plan |
| Settings | Theme, default currency, integration configuration status and local history preferences |

Press `Ctrl+K` or `⌘K` to search workspace pages and actions. In the desktop workspace, `Ctrl+Shift+B` or `⌘⇧B` toggles the sidebar.

Export full plans, allocations, verification reports and traces from the result view. Print uses a compact campaign summary. Exported plans may contain all selected source data.

## Project structure

```text
app/                   App Router pages, layout, theme and styles
  api/                 Stateless JSON and NDJSON route handlers
  workspace/           Workspace page entries
components/            Public preview, engine figure and identity
  ui/                  shadcn-style Radix/CVA Button
  workspace/           Forms, charts, workflow, verification and local state
lib/                   Schemas, pure engine, evaluator, pipeline, imports and Gemini
tests/                 Metric, feasibility, evaluator, API and provider-failure tests
e2e/                   Browser tests of normal user journeys
docs/                  Architecture, mathematical model, evidence, APIs and deployment
```

## Quality checks

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Playwright starts the production build on loopback port 3217. Close any existing listener on that port first.

## Deployment

Build with `npm ci` and `npm run build`. `npm start` defaults to the public synthetic demo. A local production workspace requires `CAMPAIGNIQ_ACCESS_MODE=local` and a loopback bind. An authenticated gateway can enable the private workspace. [Deployment guide](docs/deployment.md)

## Data and model boundaries

Opt-in browser history can retain campaign configurations and decisions using the bundled synthetic dataset. It is specific to the browser profile and is stored without application-level encryption. Imported datasets and their decisions live in workspace session memory. Switching away from the workspace or reloading clears them.

The model assumes a constant historical outcome rate within user-entered bounds. Forecasts describe that assumption and do not establish causality, lift or statistical confidence. Only the supplied currency is used. No foreign-exchange conversion takes place.

Read the [architecture](docs/architecture.md), [evidence schema](docs/evidence.md), [mathematical model](docs/reasoning.md) and [API reference](docs/api.md).

