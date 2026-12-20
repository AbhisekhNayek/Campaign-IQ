# Final release verification

Verified on 2026-12-20 using Windows, Node.js 22.17.1, npm 10.8.2 and Next.js 15.5.31. Browser checks use Chromium against the production build on loopback.

## Executed checks

| Check | Result |
| --- | --- |
| `npm run lint` | Passed |
| `npm run typecheck` | Passed |
| `npm test` | 129 passed across 11 files |
| `npm run build` | Passed. Next.js generated 25 entries and emitted the streaming and AI function duration settings. |
| `npm run test:e2e` | 19 passed against the production build, including keyboard skip-to-content and gateway timeout recovery on mobile. |
| `npm ci --dry-run --ignore-scripts --offline --no-audit --no-fund` | Passed as a local lockfile and install-plan check. |
| `npm audit --json` | Passed. The advisory registry returned 0 findings. |

The unit suite exercises the deterministic optimizer and evaluator, temporal filtering, uploads, request validation, the hosted fixture-only guard, and gateway error handling. Hosted-mode boundary tests supply fake credentials to confirm the guard rejects paid and workspace routes before execution.

## Deployment configuration

- [Vercel configuration](../vercel.json) specifies the Next.js preset, `npm ci` and `npm run build`. The repository pins Node.js 22.x.
- The function manifest declares 20 seconds for `/api/demo`, 30 for `/api/campaigns/run`, and 45 for each Gemini route. The streaming and Gemini handlers explicitly select the Node.js runtime.
- Preview and Production should both set `CAMPAIGNIQ_ACCESS_MODE=demo` and expose Vercel's system environment variables. Leave provider and operator secrets unset in the public project. The public endpoint accepts only bounded fixture commands and recomputes results per invocation. [Deployment guide](../docs/deployment.md)

## Production smoke tests on loopback

| Check | Result |
| --- | --- |
| Two independent server processes with Vercel Preview and Production environment markers | Both redirected `/workspace/studio` with 307 and rejected five paid or arbitrary-input endpoints with 403 despite conflicting workspace settings. The fake credential did not appear in the checked API responses or public markup. |
| Public request validation | Unexpected fields returned 400. An oversized command returned 413. |
| NDJSON execution and reproducibility | Each process emitted 16 stage events and a verified terminal result. Each execution had a distinct ID and the same deterministic decision fingerprint. |
| Static assets and mobile behavior | The icon returned 200. CSS, JavaScript and fonts loaded at 1440 × 960 and 390 × 844. All three cases completed at both sizes, with no browser page errors or horizontal overflow. |

The smoke tests exercised the production build with local Vercel environment simulation. They did not invoke Vercel's hosted build, CDN or Firewall.

## Release state

The repository and submission copy are prepared for review. The hosted URL, Vercel Firewall configuration, and signed-out checks on the actual deployment are pending. No deployment, contest submission, or LinkedIn publication was performed. Live Gemini acceptance is separate from the credential-free judging demo.

[Submission checklist](submission-checklist.md) · [Demo script](demo-script.md)
