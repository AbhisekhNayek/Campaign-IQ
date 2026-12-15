# Evidence exchange

Import a JSON array or UTF-8 CSV with a header row through Evidence Explorer or Campaign Studio. Files may contain up to 1,000 records and 1.5 MB. CSV supports quoted fields, escaped quotes and commas. In CSV use blank cells for nullable fields, exact true/false for booleans and base-10 integer text for numbers. JSON requires explicit null for unknown values. Unknown columns and duplicate IDs fail validation.

| Field | Accepted values |
| --- | --- |
| id | Unique ASCII letters, digits, dot, hyphen or underscore, up to 80 characters |
| source, provenance | Nonempty source name and lineage description |
| kind | Campaign report, Channel performance, Audience, Creative, A/B experiment, Pricing, Delivery |
| channel | Paid search, Paid social, Display, Email, Video |
| currency | USD, EUR, GBP, INR, each with 100 minor units per major unit |
| reportDate | Valid calendar date YYYY-MM-DD, interpreted in UTC |
| availableAt | ISO 8601 instant with timezone or null; null is explicitly excluded |
| audience | Audience label, up to 200 characters |
| synthetic | Boolean declaring source origin |
| spend, revenue | Nonnegative integer minor units, or null |
| impressions, clicks, conversions | Nonnegative integer counts, or null |

An optional context object stores typed audience definitions, creative references and descriptions, A/B variant counts and observations, unit pricing quotations, delivery periods or campaign summaries. Its type must equal the record kind. Inspect the downloaded sample for complete examples. For CSV, encode context as quoted JSON in the context column. Empty context cells omit this optional field.

Each numeric input is at most 100,000,000,000. Keep aggregated source records disjoint. Assign each record to one channel. Prices, creative assets and experiment references stay available as context. An uploaded image can be sent separately for qualitative analysis.

```json
[{
  "id":"SYN-EXAMPLE", "source":"Example search ledger",
  "provenance":"Synthetic demonstration / monthly export",
  "kind":"Channel performance", "channel":"Paid search", "currency":"USD",
  "reportDate":"2026-05-31", "availableAt":"2026-06-02T09:00:00Z",
  "audience":"Growth teams", "synthetic":true,
  "spend":100000, "revenue":320000, "impressions":48000,
  "clicks":1200, "conversions":40
}]
```

The bundled dataset includes deliberately late, undated, unselected-channel and contextual observations. Download the complete sample in Evidence Explorer. Fingerprints are SHA-256 hashes of the validated JSON records in schema field order sorted by ID. Fingerprints identify content. Provenance descriptions remain assertions supplied by the source.

Imported files are validated in the server request and retained only in workspace memory. The browser persistence decision uses the identity of the bundled dataset. An uploaded file declaring itself synthetic still stays in memory.

