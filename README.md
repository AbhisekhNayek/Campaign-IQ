<p align="center">
  <img src="assets/campaigniq-banner.svg" alt="CampaignIQ — Marketing intelligence, grounded in evidence" width="100%">
</p>

<p align="center">
  <a href="package.json"><img src="https://img.shields.io/badge/Next.js-15-171717?logo=nextdotjs&amp;logoColor=white" alt="Next.js 15"></a>
  <a href="tsconfig.json"><img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&amp;logoColor=white" alt="TypeScript 5.8"></a>
  <a href="package.json"><img src="https://img.shields.io/badge/React-19-20232A?logo=react&amp;logoColor=61DAFB" alt="React 19"></a>
  <a href="docs/architecture.md#gemini-and-the-numerical-boundary"><img src="https://img.shields.io/badge/Gemini-optional-454545?logo=googlegemini&amp;logoColor=white" alt="Optional Gemini integration"></a>
</p>

<p align="center">
  <a href="https://campaigniq-shwb.onrender.com"><strong>Open CampaignIQ</strong></a> ·
  <a href="https://www.youtube.com/watch?v=ChAbpIp-GRM&feature=youtu.be"><strong>Watch Full Overview</strong></a> ·
  <a href="#try-the-demo">Try the demo</a> ·
  <a href="#how-it-works">Architecture</a> ·
  <a href="#getting-started">Getting started</a> ·
  <a href="docs/quality-report.md">Quality report</a> ·
  <a href="docs/codex-development.md">Built with Codex</a>
</p>

**CampaignIQ turns a marketing brief into an evidence-backed budget decision.** It reconstructs which reports were available at the decision cutoff, solves the allocation in integer currency units, and checks the plan independently before releasing it. Each recommendation comes with the sources and calculations that support it.

Built with Codex for the **GeeksforGeeks Build with Codex competition**.

<img src="assets/screenshots/dashboard.png" alt="CampaignIQ Overview with verified synthetic campaign totals, allocated budget by channel, and comparison charts" width="100%">

*The workspace after a verified run using the bundled synthetic USD ledger.*

## Why CampaignIQ

A marketing team may have a budget, a target and several reports that cover different dates or use different attribution assumptions. A recommendation needs to explain which numbers were available when the decision was made, what constraints the allocation satisfies and how someone else can check it.

CampaignIQ combines a dated evidence snapshot, a constrained optimizer and a separate evaluator. Gemini can help interpret a brief or review creative. The TypeScript engine owns eligibility, metrics, allocation and projections.

| Capability | What to try |
| --- | --- |
| **Temporal Time Machine** | Compare two cutoffs to see which reports become available and how that changes the plan. |
| **Decision Integrity Lab** | Alter a copy of a verified plan and see which independent checks catch it. |
| **Scenario Simulator** | Compare two to five budgets or constraints against the same evidence snapshot. |
| **Execution Observatory** | Inspect the actual stage events, elapsed times, evidence references, and validation results in React Flow. |
| **Decision Fingerprint** | Replay a normalized request and compare the inputs, evidence, engine version, configuration, and numerical output. |
| **Creative Intelligence** | Ask Gemini for qualitative feedback on bounded PNG or JPEG assets, including side-by-side creative observations. |

## Try the demo

Start the app and choose **Try Live Demo** or open [localhost:3000/demo](http://localhost:3000/demo). The guided tour works with Gemini disabled.

| Synthetic case | What happens |
| --- | --- |
| **Growth Campaign** | Allocate ₹100,000 across Google Ads, Meta Ads, Email, and Display. The bundled case projects 621.92 conversions under the model. |
| **Temporal Safety** | Move the cutoff past the publication of two late reports. Display goes from ₹8,000 to ₹20,000 in the synthetic comparison. |
| **Decision Integrity** | Put the verified plan through the evaluator again after changing a temporary copy. |

The tour covers the request, evidence, execution, allocation, verification, scenario comparison, and temporal analysis. Skip or restart it at any point. Export a verification report as JSON or print the campaign plan. [Three-minute demo guide](docs/demo-guide.md)

## How it works

One Next.js App Router application delivers the UI and APIs. Zod validates the request and evidence at the boundary. A campaign run streams stage events via newline-delimited JSON, and the release gate returns a plan after independent verification.

```mermaid
flowchart LR
    Request[Marketing request] --> Understand[Request understanding]
    Understand --> Evidence[Evidence retrieval] --> Time[Temporal validation]
    Time --> Engine[TypeScript optimizer] --> Decision[Campaign decision]
    Decision --> Check[Independent evaluator] --> Plan[Verified plan]
    Gemini[Optional Gemini] -. reviewed brief fields .-> Understand
    Creative[Qualitative creative review] -.-> Gemini
    Engine -. stage events .-> Monitor[Execution Observatory]
    Check -. validation results .-> Monitor
```

**Temporal safety.** A report must describe a period no later than the cutoff and have a defensible publication timestamp at or before that instant. Currency, audience, channel eligibility, and performance thresholds narrow the usable evidence further.

**Optimization.** The engine pools observations into per-channel outcome rates and enforces spending floors, caps and total budget. It ranks exact rational rates using BigInt arithmetic. Filling the best available capacity yields an integer optimum under the documented bounded linear model. The same frontier supports minimum-cost planning for an outcome target. [Reasoning engine and assumptions](docs/reasoning-engine.md)

**Independent evaluation.** The evaluator reconstructs eligibility, rates, spend, bounds and projections from the supplied evidence. It checks for a beneficial transfer between channels and, for minimum cost, whether spending one unit less could still reach the target. Failed and insufficient-evidence checks block release. [Evaluator checks](docs/evaluator.md)

<img src="assets/screenshots/agent-workflow.png" alt="Agent Workflow displaying eight completed execution stages, the optional Gemini path, and the React Flow minimap" width="100%">

*The Execution Observatory in fullscreen after a verified run.*

<details>
<summary>More workspace screenshots</summary>

**Campaign Studio**

![Campaign Studio showing a verified decision and the allocation for each channel](assets/screenshots/campaign-studio.png)

**Scenario Simulator**

![Scenario Simulator comparing two verified plans and their changes in spend, outcome, and cost](assets/screenshots/scenario-simulator.png)

**Independent Evaluator**

![Independent Evaluator showing check statuses and expected and actual values for a synthetic plan](assets/screenshots/independent-evaluator.png)

**Live demo**

![Public Growth Campaign demo showing the seven-step tour and the verified allocation for the synthetic INR ledger](assets/screenshots/live-demo.png)

</details>

All product screenshots are Chromium captures of the running application using synthetic fixtures.

## Getting started

Use Node.js 22 and npm. From the repository root run:

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Choose **Launch workspace → Campaign Studio → Run campaign** to populate the dashboard, or start with **Try Live Demo**.

Copy [the environment template](.env.example) to `.env.local` when you need optional integrations or deployment settings.

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Server-only credential for brief interpretation and creative review. |
| `GEMINI_MODEL`, `GEMINI_PRICING_JSON` | Optional model and source-linked token rates for cost estimates. |
| `CAMPAIGNIQ_ACCESS_MODE` | `local` for development or a loopback workspace, `demo` for public fixtures, or `private` behind an authenticated gateway. Production defaults to `demo`. |
| `CAMPAIGNIQ_WORKSPACE_TOKEN`, `CAMPAIGNIQ_ORIGIN` | Private gateway credential and browser-facing origin when ingress rewrites the host. |
| `CAMPAIGNIQ_GITHUB_URL` | Optional HTTPS GitHub repository link for the landing page. |

The public demo starts with `npm run build` and `npm start`. For a local production workspace, set `CAMPAIGNIQ_ACCESS_MODE=local` and run `npm start -- --hostname 127.0.0.1`. The Vercel submission configuration serves the fixture-only demo. [Deployment instructions](docs/deployment.md) · [Submission checklist](submission/submission-checklist.md)

## Deploy on Render Free

Use the repository's [Render Blueprint](render.yaml) or create a **Free Web Service** with the settings below. Connect the CampaignIQ repository and use its root directory. [Render's Next.js deployment guide](https://render.com/docs/deploy-nextjs-app)

| Render setting | Value |
| --- | --- |
| Runtime and plan | Node · Free |
| Node.js version | `22.x`, selected through `package.json`. Remove any conflicting `NODE_VERSION` override. |
| Root directory | Leave blank for the repository root. |
| Build command | `npm ci --include=dev && npm run build` |
| Start command | `npm start -- --hostname 0.0.0.0` |
| Health check path | `/api/health` |
| Auto-deploy | Off in the Blueprint |

Set `NODE_ENV=production`, `CAMPAIGNIQ_ACCESS_MODE=demo` and `NEXT_TELEMETRY_DISABLED=1`. Render supplies `PORT` and `RENDER`. Leave provider credentials and the workspace gateway token unset. The build includes development dependencies because Next.js needs the project's TypeScript and CSS tooling. At runtime, `next start` reads `PORT` and runs the App Router API routes. [Render port binding](https://render.com/docs/web-services#port-binding) · [Next.js CLI](https://nextjs.org/docs/app/api-reference/cli/next#next-start-options)

After deployment, open `/api/health` for an uncached `200` response with `{"status":"available"}`. Then open `/demo` and verify Growth, Temporal Safety and Decision Integrity. The public deployment uses bundled evidence and does not need a database, disk or Gemini API key. Next.js uses one build worker on Render, and in-process limits cap concurrent demo work at four requests.

Render Free services can spin down after 15 minutes without traffic. Allow for a cold start when opening the demo. [Render Free plan limits](https://render.com/docs/free)

## Stack and source map

Next.js 15, React 19, TypeScript and Zod provide the application and domain contracts. React Flow renders the execution graph, Recharts loads on demand for the dashboard, Papa Parse handles CSV evidence, and Sharp normalizes creative images. Optional Gemini calls go through the server-side Google Gen AI SDK.

```text
app/          App Router pages and HTTP route handlers
components/   Landing, demo, and workspace UI
lib/          Domain schemas, optimizer, evaluator, pipeline, and Gemini adapter
tests/        Vitest unit and integration tests
e2e/          Browser journeys against the production server
assets/       CampaignIQ artwork and captured product screenshots
docs/         Architecture, model, evaluator, API, demo, and quality notes
.github/      Automated quality workflow
```

Use [the API reference](docs/api.md) for the public fixture commands, workspace request shapes, and streaming response format. [System architecture](docs/architecture.md) traces how those contracts cross the UI, model, and release gate.

## Verification

```sh
npm run lint
npm test
npm run build
npm run typecheck
npx playwright install chromium
npm run test:e2e
npm audit
```

Playwright starts the production build on loopback port 3217. The Render preparation passed lint, strict TypeScript, the production build, **131 Vitest tests** and **19 Playwright tests**. The earlier submission audit reported zero findings for the same dependency lockfile. [Render verification](docs/deployment.md#render-free) · [Submission verification](submission/verification-results.md)

[GitHub Actions](.github/workflows/quality.yml) runs these checks on pushes and pull requests. The public hosted status was unavailable during this review.

<details>
<summary>GitHub-hosted workflow status</summary>

[![Quality workflow status from GitHub](https://github.com/AbhisekhNayek/Campaign-IQ/actions/workflows/quality.yml/badge.svg)](https://github.com/AbhisekhNayek/Campaign-IQ/actions/workflows/quality.yml)

</details>

## Security and limits

- The public production surface accepts bounded fixture commands. Workspace APIs require local mode or a private gateway credential. Responses carrying campaign data are served with `Cache-Control: private, no-store`.
- Imported evidence stays in workspace session memory. Opt-in device history can retain briefs and decisions made with the bundled ledger. Browser-profile users can read that unencrypted history, and exported reports may contain private campaign data.
- Projections assume a stable linear response within the stated spending bounds. Source lineage supports an audit of the supplied data. Attribution overlap, saturation, causal lift and forecast calibration require additional evidence.
- The application uses process-local quotas. Shared private deployment needs tenant identity, distributed limits and controlled storage. The local suite exercises Gemini failure paths with provider doubles. Live-provider acceptance remains on the roadmap.

## Roadmap and development

The next priorities are private deployment acceptance, tenant-aware evidence storage and quotas, a live Gemini acceptance run, and stronger evidence overlap and forecast validation. [Roadmap](docs/roadmap.md)

The development record connects the human requirements to Codex-assisted implementation, debugging and executed checks, with references to the existing repository history. [Codex development notes](docs/codex-development.md)
