# CampaignIQ

CampaignIQ turns a marketing brief or structured request into a constrained budget allocation. Each plan includes its source records, independent numerical checks, a feasible reference allocation and a stage-by-stage execution trace.

## Local development

Use Node.js 22 and npm. In the project directory run:

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Launch the workspace, open Campaign Studio and run the prefilled acquisition plan. The example uses synthetic USD observations with a June 30, 2026 decision cutoff. Overview starts empty until you execute a decision. Explore the interactive sample on the landing page without creating a campaign.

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
| Settings | Theme, default currency, integration configuration status and local history preferences |

Press `Ctrl+K` or `⌘K` to search workspace pages and actions. In the desktop workspace, `Ctrl+Shift+B` or `⌘⇧B` toggles the sidebar.

Export full plans, allocations, verification reports and traces from the result view. Print uses a compact campaign summary. Exported plans may contain all selected source data.

## Project structure

```text
app/                   App Router pages, layout, theme and styles
  api/                 Stateless JSON and NDJSON route handlers
  workspace/           Eight workspace page entries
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

Build with `npm ci` and `npm run build`. Start the Node.js server with `npm start`. Configure server environment variables in the deployment environment before serving requests. Read the access controls and data-handling prerequisites before exposing the application to multiple users. [Deployment guide](docs/deployment.md)

## Data and model boundaries

Versioned localStorage retains campaign configurations and decisions using the bundled synthetic dataset. Browser history is device-specific and is not a production multi-user database. Imported datasets and their decisions live in memory for the open workspace session. Switching away from the workspace or reloading clears them. The app never persists uploaded customer evidence or API credentials to localStorage.

The model assumes a constant historical outcome rate within user-entered bounds. Forecasts describe that assumption and do not establish causality, lift or statistical confidence. Only the supplied currency is used. No foreign-exchange conversion takes place.

Read the [architecture](docs/architecture.md), [evidence schema](docs/evidence.md), [mathematical model](docs/reasoning.md) and [API reference](docs/api.md).

