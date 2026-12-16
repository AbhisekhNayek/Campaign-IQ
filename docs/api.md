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
| POST /api/ai/analyze-creative | {text,image?} → observations, limitations and call metadata. Image contains mime and base64 data; supported MIME types are image/png and image/jpeg |
| GET /api/health | Service status, engineVersion and geminiConfigured boolean |

## Stream and failures

Send Accept: application/x-ndjson to the run endpoint to consume newline-delimited events. Stage records contain type "stage" and trace. A successful run ends with type "result" and result. A failed run ends with type "error" and error. Once the stream starts its HTTP status is already committed. Inspect the terminal event before treating the run as successful.

Other failures use {error:{status,message}}. Status 400 means validation failed, 413 indicates body size, 415 indicates content type and 422 denotes infeasibility or invalid import syntax. Gemini failures return 503 when unconfigured, 502 for invalid provider output or service failure, and 504 when the application deadline expires. Unexpected server failures use a generic response. The application does not log raw prompts, imported evidence, API keys or provider errors.

The API is stateless. Exported plans contain user inputs and selected evidence and should be handled accordingly.

