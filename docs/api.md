# HTTP API

All POST requests require application/json. Send all currency amounts in integer minor units. Request bodies are capped at 2,000,000 bytes, checked both against Content-Length and actual bytes read. Shared Zod definitions live in lib/model.ts and lib/ai-schema.ts.

## Campaign request

```json
{
  "name":"Search acquisition", "objective":"Conversions",
  "budget":100000, "currency":"USD", "audience":"Growth teams",
  "start":"2026-07-01", "end":"2026-07-31", "asOf":"2026-06-30T23:59:59Z",
  "rules":[{"channel":"Paid search","min":0,"max":null}],
  "maxCPA":null, "minROAS":null
}
```

A run payload wraps this object as request and provides an evidence array as documented in the evidence schema.

| Optional request field | Behavior |
| --- | --- |
| `outcomeTarget` | Positive integer target. Activates minimum-cost planning. Use minor currency units for revenue and event counts for clicks or conversions. |
| `allowUnallocated` | Lets a maximization request spend less than the budget when productive capacity is exhausted. Minimum-cost planning always treats the budget as a ceiling. |
| `extrapolationReason` | Nonempty explanation, up to 300 characters, authorizing projections above pooled observed spend. Such channels generate a verification warning. |
| `contributionMarginBps` | Integer from 0 to 10,000. Used for break-even metrics. Defaults to 10,000. |

The `bounded-linear-v2` plan returns `allocated` and `unallocated` in minor units, `budgetUtilization` in percent, `expected` as a projected outcome and `evidenceSpend` for each allocation. The `alternative` field is null for minimum-cost requests. Without an extrapolation reason, each proposed channel allocation is limited to its pooled eligible historical spend.

| Endpoint | Input and output |
| --- | --- |
| POST /api/campaigns/run | {request,evidence} → ID, timestamp, engine version, fingerprint, request, full evidence, plan, alternative, evaluation and trace |
| POST /api/campaigns/simulate | {scenarios:[{request,evidence},…]} for 2–5 scenarios → scenarios array with a result or feasibility error per validated scenario |
| POST /api/evaluate | {request,evidence,plan} → {verified,checks}, with status, expected, actual and detail for each check |
| POST /api/evidence/validate | {format:"csv" or "json",content,request} → validated evidence, fingerprint and per-record source eligibility review |
| POST /api/ai/understand | {text} → validated partial campaign fields, review notes and call metadata |
| POST /api/ai/analyze-creative | {text,image?} → structured qualitative review and call metadata. Image contains mime and base64 data; supported MIME types are image/png and image/jpeg |
| GET /api/health | Service status, engineVersion and geminiConfigured boolean |

## Scenario, timeline and replay requests

The simulation endpoint also accepts `{scenarios:[requestA,requestB,...],evidence}` to send a shared snapshot once. It returns a result or a validation or feasibility error for each scenario.

`POST /api/campaigns/timeline` takes `{request,evidence,cutoffs:[earlier,later]}` with ordered ISO timestamps. Each cutoff has its own allocation and evaluation or feasibility error, plus evidence decisions with exclusion reasons. `newlyAvailable` lists records that pass the later temporal gate after failing the earlier one. A newly available record can still be excluded by audience, channel, currency, kind, or performance rules.

`POST /api/campaigns/replay` takes `{request,evidence,baseline,originalOutput:{plan,alternative}}`. The baseline is the `reproducibility` object from a campaign result. Replay compares the version, evidence snapshot, normalized inputs, optimization configuration, deterministic output and combined digest. It also checks the supplied original output against its saved digest. Replay runs the real allocation and evaluator and returns component-level matches without saving a campaign.

The creative endpoint accepts `{text?,audience?,brandReference?,image?,variantB?}`. Image objects contain the MIME type and canonical base64 data. Variant B requires Variant A. Each upload is limited to 700,000 bytes and eight megapixels. The server decodes still PNG or JPEG input and sends a re-encoded image to Gemini without source metadata. Output is strict JSON covering messaging, readability, CTA, audience relevance, brand consistency and qualitative A/B differences. Audience, brand and A/B observations require the corresponding context. Numeric performance claims are rejected, and creative observations never enter the evidence ledger. [Sharp input options](https://sharp.pixelplumbing.com/api-constructor/)

## Execution Observatory

Every stage transition carries the execution ID, status, UTC timestamps, structured summaries, evidence references and validation result. New runs include monotonic `offsetMs`, measured from pipeline entry, and `elapsedMs` at the stage terminal event. Stage `duration` measures that stage, while the completed or failed pipeline duration includes inter-stage overhead. Skipped stages record the blocker and share the failure timestamp. Historical traces without monotonic offsets use recorded wall-clock timestamps. NDJSON progress is usable from Campaign Studio and the Agent Workflow view.

Gemini endpoints return a sanitized request receipt when a provider attempt occurred. The receipt carries operation, model, status, timestamps, duration and provider-reported token counts when available. Failed provider attempts return their receipt with the structured API error. Client-side checks, malformed uploads and missing credentials never count as provider attempts. The workspace keeps a session log. Only reviewed brief interpretation is linked to a campaign execution. Creative results and activity stay independent from the allocator.

Optional `GEMINI_PRICING_JSON` maps an exact model ID to an object with `inputUsdPerMillion`, `outputUsdPerMillion` and an HTTPS `source` for the applicable standard text and image rates. Supply current rates for the configured billing tier and model. No rates are bundled. An estimate requires consistent reported input, output and total token counts. It includes reported thinking tokens and is withheld for cached input or unsupported token categories. No application response-cache instrumentation is enabled. [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing)

## Stream and failures

Send Accept: application/x-ndjson to the run endpoint to consume newline-delimited events. Stage records contain type "stage" and trace. A successful run ends with type "result" and result. A failed run ends with type "error" and error. Once the stream starts its HTTP status is already committed. Inspect the terminal event before treating the run as successful.

Other failures use {error:{status,message}}. Status 400 means validation failed, 413 indicates body size, 415 indicates content type and 422 denotes infeasibility or invalid import syntax. Gemini failures return 503 when unconfigured, 502 for invalid provider output or service failure, and 504 when the application deadline expires. Unexpected server failures use a generic response. The application does not log raw prompts, imported evidence, API keys or provider errors.

The API is stateless. Exported plans contain user inputs and selected evidence and should be handled accordingly.

## Access and resource limits

Production serves the synthetic demo by default. `POST /api/demo` accepts an operation and case ID, plus a budget for scenario comparisons or a mutation kind for trials. The server selects the fixture evidence. The public route does not accept supplied campaign requests, private datasets, or model prompts. Fixture baselines are cached in process for comparison and integrity; the live planner streams a fresh execution.

General workspace and Gemini routes require local mode or a private gateway credential. JSON bodies are capped at 2,000,000 bytes, 32,000 bytes for brief interpretation and 4,096 bytes for demo commands. Headers alone cannot increase the enforced stream limit. Body reads have a ten-second deadline, and Gemini provider calls have a twenty-second deadline. Response bodies with campaign data are not HTTP-cacheable. Deployment configuration, quotas and trusted-ingress requirements are documented in [deployment](deployment.md).

