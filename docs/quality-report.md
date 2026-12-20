# CampaignIQ production-readiness review

Review date 2026-12-20. Local verification used Windows, Node.js 22.17.1, npm 10.8.2 and Playwright Chromium against the production build.

## Release decision

The public synthetic demo is the default production surface. The arbitrary-input workspace is intended for a local workstation or an authenticated gateway. This review did not establish readiness for a shared tenant service with private campaign data.

## Scope and findings

| Surface | Review and remediation |
| --- | --- |
| Landing and public demo | Reviewed navigation anchors, repository links, theme controls, architecture visualization, preview, loading, retry, case switching, step controls, reset, downloads and print. The landing preview uses server-computed summaries. The demo sends fixture commands to a dedicated endpoint that accepts only bounded public parameters. |
| Workspace shell and Overview | Reviewed sidebar, mobile dialog, command palette, breadcrumbs, shared loading/error UI, theme and toast behavior. Lazy-load the chart only when campaign data exists and preserve the selected reporting currency. |
| Studio, forms and results | Reviewed both input modes, channel controls, run, execution status, tabs, CSV/JSON/print and replay. A workspace lock prevents overlapping runs during navigation. Date inputs retain milliseconds. |
| Evidence and Creative Intelligence | Reviewed import selectors, file errors, fingerprints, filters, source inspection, uploads and AI observations. Memoized pooled eligibility, paginated evidence, and added immediate locks around import and image analysis. |
| History and Settings | Reviewed open, duplicate, search, sort, export, delete, settings and clearing. New device saves require opt-in. Synthetic snapshot matching uses complete canonical evidence and duplication clears the prior interpretation receipt. |
| Scenario Simulator, Temporal Time Machine and Decision Integrity Lab | Reviewed scenario controls, comparison, cutoff reconstruction, trials, errors and original-plan preservation. Existing deterministic logic drives workspace and public demonstrations. |
| Agent Workflow and Independent Evaluator | Reviewed stream and archived traces, stage controls, reference and validation summaries, pricing links and evaluation selection/exports. Stored pricing receipt links are restricted to HTTPS. |
| APIs, pipeline and model | Reviewed campaign run, replay, simulation, timeline, evaluation, evidence upload, creative, interpretation, health and the public fixture route. Reviewed schemas, unit conversions, optimization, independent checks, temporal precision, input normalization, reproducibility, reports and AI receipts. Numerical semantics and engine version are unchanged. |

## Security

| Finding | Resolution or remaining limit |
| --- | --- |
| Arbitrary-input and paid-provider APIs could be exposed alongside the public demo | Production defaults to demo mode. Workspace APIs require a local mode or an authenticated gateway's server-side bearer credential. Private responses use `Cache-Control: private, no-store`. |
| No application request quotas | Added separate request and concurrency limits for the demo, workspace and Gemini. No caller-supplied IP header is trusted. Limits are process-local and return `Retry-After`. Shared deployments still need a trusted gateway with distributed limits, identity and spend controls. |
| Expensive and untrusted requests | JSON is parsed as valid UTF-8 and validated with Zod. Bodies have a byte limit and a ten-second read deadline. Brief and public commands have smaller limits. Creative uploads require canonical base64, matching PNG/JPEG signatures, bounded decoding and image re-encoding. |
| Untrusted text, image instructions and provider replies | Gemini is server-only, has a twenty-second provider deadline and receives delimited data under fixed instructions. Calls have no tools. Responses are bounded and must match strict schemas. Semantic fields remain editable and the allocator and evaluator operate independently of Gemini. Prompt instructions and schemas reduce risk and cannot establish semantic accuracy. |
| Accidental disclosure in browser storage or diagnostics | Device persistence is opt-in and imported evidence stays in memory. Existing device records are retained for explicit review or deletion. React renders supplied text as text. API failures omit raw provider errors and credentials, and the checked-in browser debug log was removed. Downloaded files remain the operator's responsibility. |
| Browser origin and framing | Reject foreign browser origins, deny framing and plugin content, enforce MIME sniffing protection and remove referrer data. The CSP does not yet restrict script sources or require nonces. |
| Dependency maintenance | Upgraded Next.js and its ESLint configuration to 15.5.31. The npm advisory service returned zero findings for the updated lockfile. The release bulletin was checked separately from the registry scan. [Next.js December 2026 security release](https://nextjs.org/blog/december-2026-security-release) |

## Performance

| Route | Previous First Load JS | Reviewed First Load JS |
| --- | ---: | ---: |
| Landing `/` | 145 kB | 138 kB |
| Overview `/workspace` | 261 kB | 155 kB |
| Live demo `/demo` | 202 kB | 202 kB |

Sizes are from Next.js production build reports. The chart loads on demand, evidence displays at most 50 rows per page, and unchanged evidence eligibility is reused between searches. The reviewed version cached public fixture baselines. The submission release now recomputes them per invocation. [Final release verification](../submission/verification-results.md)

### Browser lab observations

One unthrottled loopback Chromium visit per route used the Performance Observer APIs. The interaction column is the observed duration for one tested action and cannot establish real-user INP.

| Route and viewport | LCP | CLS | Sampled interaction |
| --- | ---: | ---: | ---: |
| Landing, 1366 × 900 | 344 ms | 0.000 | 48 ms |
| Live demo, 390 × 844 | 236 ms | 0.001 | 40 ms |
| Overview, 1366 × 900 | 524 ms | 0.000 | 64 ms |

The three samples showed no page errors or horizontal overflow. A separate production-mode smoke check returned a 307 workspace redirect and a 403 arbitrary-input API response in default demo mode. Its synthetic run returned 200 and verified. Private health returned 401 before authorization and 200 with the configured test credential.

## Verification

| Check | Result |
| --- | --- |
| ESLint | Passed |
| Strict TypeScript | Passed |
| Vitest | 125 passed across 11 files |
| Production build | Passed on Next.js 15.5.31 |
| Playwright | 18 passed against the production server |
| npm audit | 0 findings |

Vitest covers metric calculations, exhaustive small-budget optimization, infeasibility, conservation, exact timing, evidence validation, evaluator independence, reproducibility, API schemas, Gemini failures and image errors. Added boundary tests cover production access modes, origin checks, rate and concurrency quotas, request limits and safe public baseline reuse. Browser coverage includes the three end-to-end demonstration flows and workspace navigation, import, failure recovery, report exports, visualization and history.

The Windows runner needed explicit shutdown of its own production test server after the final case. Playwright then exited successfully.

GitHub Actions is configured to install from the lockfile, audit, lint, test, build, type-check and run Chromium Playwright. The hosted workflow has not run as part of this local review. Live Gemini responses, load across replicas, older browsers and real-user Core Web Vitals require separate verification. [Deployment requirements](deployment.md)
