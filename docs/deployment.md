# Deployment and operation

Use a Node.js host with Next.js App Router streaming support. Use Node 22 and preserve package-lock.json. The production commands are:

```sh
npm ci
npm run build
npm start
```

Set PORT as needed or pass `npm start -- --port 8080`. A static file host cannot execute the API routes. For a managed Next.js platform, use the Next.js preset and the checked-in lockfile. [Next.js deployment documentation](https://nextjs.org/docs/app/getting-started/deploying)

## Access modes

| Mode | Intended use | Behavior |
| --- | --- | --- |
| `demo` | Public product demonstration | Production default. Workspace links redirect to the live demo. Only the fixed synthetic demo API accepts work. Leave Gemini credentials out of this deployment. |
| `local` | Developer workstation | Development default. Set explicitly to test a production build locally and bind it to `127.0.0.1` with `npm start -- --hostname 127.0.0.1`. The arbitrary-input workspace APIs are available to the local browser. |
| `private` | Authenticated operator workspace | The gateway authenticates and authorizes the operator, then injects a matching `Authorization: Bearer` credential on workspace API requests. Set `CAMPAIGNIQ_WORKSPACE_TOKEN` to a random secret of at least 32 characters. Keep it out of the browser, replace incoming Authorization at the gateway and block direct network access to the Next.js origin. |

Set `CAMPAIGNIQ_ORIGIN` to the browser-facing origin if ingress rewrites Host. Reject foreign origins at the application layer and enforce body limits, timeouts and per-identity quotas at ingress. The in-process limits per minute are 120 demo, 90 workspace, and 12 AI requests. The concurrent limits are eight demo, eight workspace, and two AI operations per process. Responses include a Retry-After header on rate limits. Enforce distributed limits and provider spend caps at the gateway when running multiple replicas. [OWASP API resource consumption](https://api-security.owasp.org/editions/2023/en/0xa4-unrestricted-resource-consumption/)

Keep `GEMINI_API_KEY` in the server's secret store for a private or local environment. Configure `GEMINI_MODEL` if needed. Use `/api/health` through the workspace access boundary to check integration status. In demo mode, smoke-test `/demo` with a synthetic run. API responses containing decisions, evidence and reports carry `Cache-Control: private, no-store`.

## Before public multi-user access

Use demo mode for public access. Limit private mode to authenticated operators on managed browser profiles until the following controls are in place.

- Enforce tenant-level authorization for any future shared evidence, saved plans and exports. The private gateway credential asserts ingress authorization and does not identify individual users to CampaignIQ.
- Replace device-specific browser history with encrypted durable storage, tenant isolation, migrations, backups, retention/deletion controls and access auditing.
- Apply per-user and per-tenant request limits, concurrent execution limits, Gemini token quotas and spend controls. Add authenticated session and CSRF protection appropriate to the deployment.
- Use TLS, request limits at ingress and application layers, provider egress restrictions and protected server secrets with rotation. Configure the reverse proxy to preserve NDJSON streaming.
- Review logging, observability and model-provider data handling for customer obligations. Use minimal redacted events and avoid raw evidence, prompts, images and credentials.
- Scan the locked dependencies and service configuration before release. Test authorization boundaries and recovery procedures against the deployment environment.

Campaign history is browser-local and off by default for new saves. Previously stored decisions remain until deleted via Settings or cleared as site data. An opted-in plan can include private names, audiences and budgets, even when its evidence is synthetic. Anyone with access to the browser profile or scripts running on the origin can read unencrypted localStorage. Use separate managed profiles and avoid saving sensitive briefs. Imported evidence stays in session memory, and explicitly exported files may contain private information. [OWASP HTML5 storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html)

