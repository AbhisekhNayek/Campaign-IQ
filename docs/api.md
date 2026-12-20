# HTTP API

CampaignIQ's App Router handlers accept UTF-8 JSON at `/api/*`. Use `Content-Type: application/json` for POST and represent monetary inputs in integer minor units. Definitions live in [domain schemas](../lib/model.ts) and [Gemini schemas](../lib/ai-schema.ts).

## Public demo

`POST /api/demo` selects bundled synthetic evidence on the server. Production defaults to this public surface. It accepts fixture commands with the following shapes:

| Operation | Body fields | Result |
| --- | --- | --- |
| `run` | `operation`, `caseId` | Live decision, verification and execution trace. Send the NDJSON Accept header for live stage events. |
| `scenario` | `operation`, `caseId`, `budget` | Comparable baseline and changed plan, or a feasibility error for the changed budget. |
| `timeline` | `operation`, `caseId: "temporal"` | Fixed earlier and later decisions with source eligibility and newly available records. |
| `trial` | `operation`, `caseId`, `kind` | Description and evaluation of a temporary modified copy. Trial kinds are `budget`, `metric`, `future`, `channel` and `missing`. |

Case IDs are `growth`, `temporal` and `integrity`. Supply only the fields for the selected command. The API resolves fixed synthetic snapshots and recomputes each result within its invocation.

```sh
curl --no-buffer http://localhost:3000/api/demo \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/x-ndjson' \
  --data '{"operation":"run","caseId":"growth"}'
```

## Planning and evaluation

These endpoints require local mode or an authorized private gateway. `request` is a structured campaign and `evidence` is an array of [source records](evidence.md).

| Endpoint | Request | Response |
| --- | --- | --- |
| `POST /api/campaigns/run` | `{request, evidence}` | Execution ID, creation date, engine version, fingerprint, normalized request, evidence, plan, optional baseline, evaluation, trace and reproducibility metadata. |
| `POST /api/campaigns/simulate` | Two to five scenarios, each containing its own `request` and `evidence`. Alternatively, send `{scenarios: [requestA, requestB], evidence}` for one shared snapshot. | Each scenario has a result or its own error. |
| `POST /api/campaigns/timeline` | `{request, evidence, cutoffs: [earlier, later]}` with ordered zoned ISO timestamps. | Each cutoff has evidence decisions and a result or error. `newlyAvailable` lists records that pass the second temporal gate after failing the first. Other eligibility gates still apply. |
| `POST /api/campaigns/replay` | `{request, evidence, baseline, originalOutput: {plan, alternative}}` | Component-level matches and a fresh reproducibility record. `baseline` is the `reproducibility` object from a prior run. Replay compares the supplied original output with its saved digest and recomputes the plan. |
| `POST /api/evaluate` | `{request, evidence, plan}` | `{verified, checks}`. Each check includes `name`, `status`, `expected`, `actual` and `detail`. A failed check is a valid evaluation response. |
| `POST /api/evidence/validate` | `{format, content, request}`. Format is `csv` or `json`, and content is the file text. | Validated records, evidence fingerprint, and eligibility reasons. |
| `GET /api/workspace/status` | None. | Availability, engine version and a Gemini configuration boolean. |

### Structured campaign example

Wrap this object under `request` and supply matching evidence alongside it.

```json
{
  "name": "Search acquisition",
  "objective": "Conversions",
  "budget": 100000,
  "currency": "USD",
  "audience": "Growth teams",
  "start": "2026-07-01",
  "end": "2026-07-31",
  "asOf": "2026-06-30T23:59:59Z",
  "rules": [{ "channel": "Paid search", "min": 0, "max": null }],
  "maxCPA": null,
  "minROAS": null
}
```

`outcomeTarget` activates minimum-cost planning. It uses integer event counts for clicks and conversions or minor units for revenue. `allowUnallocated` applies to maximization requests. `contributionMarginBps` controls break-even calculations and defaults to 10,000. A supplied `extrapolationReason` can allow allocations above pooled historical spend and causes a warning when used.

The `bounded-linear-v2` plan returns allocations, `allocated` and `unallocated` in minor units, `budgetUtilization` in percent, and `expected` in objective units. The illustrative channel-order `alternative` is null for minimum-cost runs. [Optimization model](reasoning-engine.md)

## Public health check

`GET /api/health` returns `{"status":"available"}` with HTTP 200 and `Cache-Control: no-store`. It is available in demo mode and makes no provider or datastore calls. Workspace configuration is available through the guarded status endpoint above.

## Optional Gemini services

| Endpoint | Request | Result |
| --- | --- | --- |
| `POST /api/ai/understand` | `{text}` with a brief up to 4,000 characters. | Editable campaign fields, notes, and call metadata. The user reviews the fields before planning. |
| `POST /api/ai/analyze-creative` | `{text?, audience?, brandReference?, image?, variantB?}`. Provide text or Variant A. Variant B requires Variant A. | Qualitative observations about messaging, readability, CTA, audience, brand and A/B differences when supported by the supplied inputs. |

Images are `{mime, data}` objects with canonical base64 for a still PNG or JPEG. Each is limited to 700,000 bytes and eight megapixels. The server decodes and re-encodes images without source metadata. Creative observations stay outside the performance ledger. [Image decoder options](https://sharp.pixelplumbing.com/api-constructor/)

A provider attempt can return a sanitized `call` receipt with model ID, timestamps, duration, status and available token counts. Queuing and validation before the provider call do not count as attempts. Optional `GEMINI_PRICING_JSON` maps exact model IDs to `inputUsdPerMillion`, `outputUsdPerMillion` and an HTTPS `source`. Cost estimates require reconcilable token counts and supported token categories. [Gemini API pricing reference](https://ai.google.dev/gemini-api/docs/pricing)

## Streaming and failures

Send `Accept: application/x-ndjson` to stream a run. Each newline contains a JSON event.

| Event | Meaning |
| --- | --- |
| `{"type":"stage","trace":…}` | Stage start or terminal state. Includes execution ID, UTC timestamps, elapsed offsets, measured duration, evidence references, input/output summaries and validation. |
| `{"type":"result","result":…}` | Verified terminal decision. |
| `{"type":"error","error":…}` | Terminal failure after the stream started. A stream can have HTTP 200 before the terminal failure arrives. |

Non-stream failures carry `{error: {status, message}}` and can include a sanitized Gemini receipt when a provider attempt occurred. Typical status codes are 400 for validation, 401 or 403 for access, 408 for a body-read timeout, 413 for size, 415 for media type, 422 for infeasibility or import syntax, 429 for quota, and 502, 503 or 504 for provider failures, missing configuration or provider timeout.

The standard JSON limit is 2,000,000 bytes. Brief interpretation is limited to 32,000 bytes and fixture commands to 4,096 bytes. The body-read deadline is ten seconds and Gemini calls have a twenty-second provider deadline. Quota responses include `Retry-After`. Campaign responses use `Cache-Control: private, no-store`. Review server access and export handling before sending private data. [Deployment and quotas](deployment.md)
