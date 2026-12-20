# Deployment and operation

Use a Node.js host with Next.js App Router streaming support. Use Node 22 and preserve package-lock.json. The production commands are:

```sh
npm ci
npm run build
npm start
```

Set PORT as needed or pass `npm start -- --port 8080`. A static file host cannot execute the API routes. For a managed Next.js platform, use the Next.js preset and the checked-in lockfile. [Next.js deployment documentation](https://nextjs.org/docs/app/getting-started/deploying)

## Vercel submission release

| Setting | Value |
| --- | --- |
| Framework and project root | Next.js, repository root. [Project configuration](../vercel.json) |
| Install and build | `npm ci`, then `npm run build`. Keep Next.js output detection enabled. |
| Node.js | `22.x` is pinned in `package.json`. Vercel selects the supported patch release. [Node.js version selection](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) |
| Preview and Production environment | Set `CAMPAIGNIQ_ACCESS_MODE=demo` in both. Enable system environment variables. The app also enforces demo mode when `VERCEL=1` or `VERCEL_ENV` identifies Preview or Production. [Vercel system variables](https://vercel.com/docs/environment-variables/system-environment-variables) |
| Gemini and operator secrets | Leave `GEMINI_API_KEY`, `GEMINI_PRICING_JSON` and `CAMPAIGNIQ_WORKSPACE_TOKEN` unset in both environments. Paid model and arbitrary-input routes reject requests in demo mode. |
| Browser origin | Leave `CAMPAIGNIQ_ORIGIN` unset for native Vercel domains so the same-origin demo works on generated Preview URLs and Production. If another ingress requires an override, configure the exact browser-facing origin for each environment. |
| Function runtime and duration | Node.js handles route requests. The demo has a 20-second budget, workspace execution has 30 seconds, and the local/private Gemini handlers have 45 seconds. [Vercel function duration](https://vercel.com/docs/functions/configuring-functions/duration) |

The demo route caps the request at 4,096 bytes. Other JSON handlers use a 2,000,000-byte application cap, with a 32,000-byte cap for brief interpretation. These fit below Vercel's standard request ceiling. Stage events use a Web Streams response with `application/x-ndjson`. The browser shows a retryable error for upstream timeouts or unexpected response formats. [Vercel function limits](https://vercel.com/docs/functions/limitations) · [Vercel streaming](https://vercel.com/docs/functions/streaming-functions)

Each demo command resolves the fixture, baseline, and evaluation within its invocation. Fixtures ship with the code. The runtime uses no persistent local files, server sessions, or cross-invocation result cache. The process-local limiter is a best-effort backstop. Configure Vercel Firewall rate limiting for `POST /api/demo` before public traffic. As a starting point, use a fixed 60-second window at 60 requests per IP and verify it with the intended judging traffic. Counts can be regional. [Vercel WAF rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting)

After approval, verify the actual Preview URL before sharing it. From a signed-out browser, open the landing page, load the icon and CSS, and run all three demo cases. Check the mobile layout, print and report export, and confirm an NDJSON request ends in a verified result. Confirm workspace navigation redirects to `/demo` and paid AI and arbitrary-input APIs return 403. Verify the submission URL separately from any deployment-protected Preview. [Submission checklist](../submission/submission-checklist.md)

## Access modes

| Mode | Intended use | Behavior |
| --- | --- | --- |
| `demo` | Public product demonstration | Production default. Workspace links redirect to the live demo. Only the fixed synthetic demo API accepts work. Leave Gemini credentials out of this deployment. |
| `local` | Developer workstation | Development default. Set explicitly to test a production build locally and bind it to `127.0.0.1` with `npm start -- --hostname 127.0.0.1`. The arbitrary-input workspace APIs are available to the local browser. |
| `private` | Authenticated operator workspace on a separate Node.js host | The gateway authenticates and authorizes the operator, then injects a matching `Authorization: Bearer` credential on workspace API requests. Set `CAMPAIGNIQ_WORKSPACE_TOKEN` to a random secret of at least 32 characters. Keep it out of the browser, replace incoming Authorization at the gateway and block direct network access to the Next.js origin. |

Set `CAMPAIGNIQ_ORIGIN` to the browser-facing origin if ingress rewrites Host. Reject foreign origins at the application layer and enforce body limits, timeouts and per-identity quotas at ingress. The in-process limits per minute are 120 demo, 90 workspace, and 12 AI requests. The concurrent limits are eight demo, eight workspace, and two AI operations per process. Responses include a Retry-After header on rate limits. Enforce distributed limits and provider spend caps at the gateway when running multiple replicas. [OWASP API resource consumption](https://api-security.owasp.org/editions/2023/en/0xa4-unrestricted-resource-consumption/)

Keep `GEMINI_API_KEY` in the server's secret store for a private or local environment. Configure `GEMINI_MODEL` if needed. Use `/api/workspace/status` through the workspace access boundary to check integration status. Use `/api/health` for a public readiness probe and `/demo` for a synthetic run. API responses containing decisions, evidence and reports carry `Cache-Control: private, no-store`.

## Render Free

The [Blueprint](../render.yaml) provisions one native Node.js Free Web Service. No disk or backing service is needed. The [README](../README.md#deploy-on-render-free) lists the same settings for manual service creation. Keep the repository's Node.js 22.x engine selection and leave Render's assigned port in place. [Render Node.js version selection](https://render.com/docs/node-version)

Render supplies `RENDER=true` at build time and runtime. CampaignIQ uses one Next.js build worker and caps simultaneous workspace and demo work at four requests per process. Render treats `CAMPAIGNIQ_ACCESS_MODE=local` as demo mode. A separately configured private service still requires gateway authorization for workspace requests. The public health check avoids provider calls, filesystem reads and workspace rate limits. [Render environment variables](https://render.com/docs/environment-variables) · [Render health checks](https://render.com/docs/health-checks)

The local production smoke test used Render's environment settings and a test `PORT` of 10137. The Node.js server listened on `0.0.0.0:10137`, the public health check returned 200, and the browser completed all three demo cases with Gemini disabled. The configured service has yet to be deployed on Render.

## Before public multi-user access

Use demo mode for public access. Limit private mode to authenticated operators on managed browser profiles until the following controls are in place.

- Enforce tenant-level authorization for any future shared evidence, saved plans and exports. The private gateway credential asserts ingress authorization and does not identify individual users to CampaignIQ.
- Replace device-specific browser history with encrypted durable storage, tenant isolation, migrations, backups, retention/deletion controls and access auditing.
- Apply per-user and per-tenant request limits, concurrent execution limits, Gemini token quotas and spend controls. Add authenticated session and CSRF protection appropriate to the deployment.
- Use TLS, request limits at ingress and application layers, provider egress restrictions and protected server secrets with rotation. Configure the reverse proxy to preserve NDJSON streaming.
- Review logging, observability and model-provider data handling for customer obligations. Use minimal redacted events and avoid raw evidence, prompts, images and credentials.
- Scan the locked dependencies and service configuration before release. Test authorization boundaries and recovery procedures against the deployment environment.

Campaign history is browser-local and off by default for new saves. Previously stored decisions remain until deleted via Settings or cleared as site data. An opted-in plan can include private names, audiences and budgets, even when its evidence is synthetic. Anyone with access to the browser profile or scripts running on the origin can read unencrypted localStorage. Use separate managed profiles and avoid saving sensitive briefs. Imported evidence stays in session memory, and explicitly exported files may contain private information. [OWASP HTML5 storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html)

