# Privacy-preserving demand intelligence: available capabilities

Date checked: 2026-08-18

This is a source-led architecture note for a possible utility that learns from
natural-language map searches without publishing or retaining people's raw
requests. It does not change product code or public data. "Anonymous" is not a
privacy guarantee: a free-text request can disclose health, family, immigration,
work, or other sensitive context, and repeated anonymous events can still be
linked or differenced.

## Current repository boundary

The working tree currently has a Next.js Route Handler at
`apps/web/app/api/map/search/route.ts`. It accepts a 240-character request,
enforces a 4 KB body limit and the existing Upstash or in-memory rate limiter,
interprets through `apps/web/src/map/publicSearchAi.ts` (Anthropic when
configured, deterministic local matching otherwise), ranks the in-memory map
catalog, and returns `Cache-Control: private, no-store`. The route is not a
telemetry pipeline today. Firebase Admin and Firestore are already used by the
server application.

The strongest shape is to keep the synchronous search path useful without
telemetry, then add a separate, short-lived demand-ingest path that stores only
fixed-vocabulary intent buckets, coarse time/area buckets, a rotating privacy
unit, and a retention deadline. Never treat a query hash, embedding, IP address,
Firebase UID, or App Check token as a public or permanently anonymous identity.

## Capabilities that change the architecture

1. **Strict structured intent output, with refusal handling.** OpenAI Structured
   Outputs can enforce a supplied JSON Schema, expose safety refusals
   programmatically, and provide JavaScript/Zod helpers. This is a cleaner
   contract than extracting arbitrary JSON and then hoping validation repaired
   it. Use the same narrow schema already implied by the map search code:
   enums for layer, sector, work mode, employment type, coarse area, and a
   boolean/enum for demand signals. Keep Zod validation and a deterministic
   fallback even when a remote provider is used. This capability changes the
   interpreter boundary, not the product's claim about what a search means.
   [OpenAI Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs)

2. **Optional on-device intent or embedding inference.** Transformers.js runs
   ONNX models in the browser, with CPU/WASM fallback and WebGPU acceleration
   when available. A small quantized classifier can turn a request into the
   fixed vocabulary locally, so the default telemetry opt-in can send only
   coarse buckets or send nothing. WebGPU is still experimental in some
   browsers, so this must be capability-detected and never be the only search
   path. This extends the repository's existing deterministic local parser; it
   is not a reason to ship a large model to every visitor.
   [Transformers.js WebGPU guide](https://huggingface.co/docs/transformers.js/en/guides/webgpu)
   and [Transformers.js](https://huggingface.co/docs/transformers.js/main/index)

3. **Embeddings plus Firestore vector search for semantic demand clusters.**
   OpenAI's `text-embedding-3-small` is available for search, clustering, and
   classification and is currently listed at $0.02 per 1M input tokens. Cloud
   Firestore can store vectors and run nearest-neighbor queries through a
   vector index, but it does not generate the vectors. This can replace
   hand-maintained term expansion when the catalog or demand vocabulary grows.
   Keep user-query vectors ephemeral unless there is an explicit, reviewed
   privacy design: embeddings are still derived from the request and can leak
   meaning. Persist vectors for source-owned listings or aggregate demand
   prototypes, not raw per-person searches.
   [OpenAI embeddings guide](https://developers.openai.com/api/docs/guides/embeddings),
   [embedding model and price](https://developers.openai.com/api/docs/models/text-embedding-3-small),
   and [Firestore vector search](https://firebase.google.com/docs/firestore/vector-search)

4. **Asynchronous Batch API for offline classification and embeddings.** The
   OpenAI Batch API accepts JSONL requests for Responses, embeddings, and
   moderation, returns within a 24-hour window, and is documented at a 50%
   discount to synchronous APIs. This is useful for a nightly or hourly
   demand-rollup job, not for the interactive `/api/map/search` request. If
   adopted, write only de-identified bucket records to a queue, upload a batch
   from a privileged Node worker, verify every `custom_id`, write aggregate
   results, and delete the input/output artifacts on a defined schedule. The
   batch input should never be the raw request log.
   [Batch API reference](https://platform.openai.com/docs/api-reference/batch/object?api-mode=responses),
   [OpenAI API pricing](https://developers.openai.com/api/docs/pricing)

5. **Firestore TTL plus server-side aggregation for the raw-event lifecycle.**
   Firestore supports `count()`, `sum()`, and `average()` aggregation queries
   that return only the aggregate result, and TTL policies can expire documents
   in a collection group. TTL deletion is not immediate and typically completes
   within 24 hours, so it is a backstop rather than the privacy boundary. A
   demand collection should therefore use an `expireAt` field, unindexed where
   appropriate, avoid subcollections under expiring documents, and perform an
   explicit deletion or compaction after the aggregate is committed. Exact
   Firestore counts alone are not safe public intelligence: repeated narrow
   queries can reveal contributors.
   [Firestore aggregation queries](https://firebase.google.com/docs/firestore/query-data/aggregation-queries)
   and [Firestore TTL policies](https://firebase.google.com/docs/firestore/ttl)

6. **Differentially private release, only at the publication boundary.**
   BigQuery now supports differentially private `COUNT`, `SUM`, `AVG`, and
   percentile aggregates with a `privacy_unit_column`, `epsilon`, `delta`,
   contribution bounds, and a maximum number of groups per privacy unit. The
   query adds noise and removes small groups. Google's first-party library also
   provides lower-level mechanisms, but explicitly leaves contribution bounding
   to the caller. This would require a new Firestore-to-BigQuery analytics path
   or a separate privacy worker, so it is a later architecture decision, not a
   helper to drop into the current request route. Do not claim DP until the
   privacy unit, contribution limits, budget accounting, minimum release size,
   and repeated-query policy are specified and tested.
   [BigQuery differential privacy](https://docs.cloud.google.com/bigquery/docs/differential-privacy),
   [DP aggregate functions](https://docs.cloud.google.com/bigquery/docs/reference/standard-sql/aggregate-dp-functions),
   and [Google's DP library](https://github.com/google/differential-privacy)

7. **App Check and moderation as separate abuse gates.** Firebase App Check can
   send a web token to a custom backend, where the Admin SDK verifies it; its
   limited-use token and replay-protection path is available for especially
   sensitive endpoints, with an added network round trip. This complements the
   route's existing IP-based limiter but is not identity or consent. Add it
   before any paid model call, keep a local fallback for unverified visitors,
   and avoid using the token as a long-lived demand key. OpenAI's moderation
   endpoint classifies text or images, the `omni-moderation-latest` model is
   current in the docs, and the endpoint is free. Moderate before expensive
   interpretation and retain only the decision/category needed for abuse
   operations, not the submitted text.
   [App Check custom backend](https://firebase.google.com/docs/app-check/web/custom-resource),
   [App Check token verification](https://firebase.google.com/docs/app-check/custom-resource-backend),
   and [OpenAI Moderation](https://developers.openai.com/api/docs/guides/moderation)

8. **Keep the AI/Firebase path on Node; use Edge only for pure preflight.**
   Next.js makes Node the default runtime and documents that Edge lacks native
   Node APIs and may reject packages that depend on them. Firebase's current
   Admin Node SDK requires Node 22 or newer. The existing Next.js app declares
   Node 24 and imports Firebase Admin and server-side provider clients, so the
   search interpreter, Firestore writes, App Check verification, and batch
   worker should stay in a Node runtime. An Edge layer can still handle cheap
   size/content checks or a cacheable public response, but splitting the route
   is required before moving privileged Firebase or provider work to Edge.
   [Next.js runtime configuration](https://nextjs.org/docs/app/api-reference/file-conventions/route-segment-config),
   [Next.js Edge limitations](https://nextjs.org/docs/pages/api-reference/edge),
   and [Firebase Admin setup](https://firebase.google.com/docs/admin/setup)

## Recommended order

First define the demand event schema and retention/deletion behavior, then add
App Check plus a moderation/rate-limit gate to the remote path. Keep local
interpretation as the no-telemetry default. Add strict structured output only
behind a provider adapter, and use Batch for offline rollups. Add Firestore
vectors only when deterministic matching has an observed recall problem. Add
BigQuery differential privacy only when Buffalo Projects has a real public
demand report to release; it is a governance and data-pipeline decision, not a
cosmetic analytics feature.

## Data-control caveat for OpenAI

OpenAI states that API data is not used to train models by default, but its
default abuse-monitoring logs may contain prompts, responses, and derived
metadata for up to 30 days. Zero Data Retention and Modified Abuse Monitoring
require prior approval, and some API features retain application state even
under those controls. Therefore, sending only a coarse, de-identified intent
payload is the safer default; do not promise zero retention merely because an
API key is server-side.
[OpenAI data controls](https://platform.openai.com/docs/models/default-usage-policies-by-endpoint)
