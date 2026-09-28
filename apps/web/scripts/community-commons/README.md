# Community Commons in Buffalo Projects

`/datatest` is a password-protected consumer of Community Commons. The deployed app reads private **Firestore**, never a developer's filesystem. It uses Buffalo's existing colors, typography and controls.

## Hosted data

- `communityCommonsConfig/current` points to the verified snapshot.
- `communityCommonsSnapshots/{version}` holds its manifest, counts and SHA-256 hashes.
- Its `objects` subcollection holds compressed search, evidence and archive files in documents below 600 KB. Large archives are split into numbered chunks. The publisher limits write batches to 6 MB.
- The complete `commons.sqlite`, `enrichment.sqlite`, and `works.sqlite` archives preserve source observations, relationship evidence, history, original HTTP response bytes, enrichment jobs, and credited work. The browser receives only paginated summaries or the selected record.
- Private consumer annotations and reconciliation workspaces are not part of this people-data publication.

Firestore's deployed rules deny all direct client reads and writes. Only authorized server routes use the Admin SDK. No people records, passwords, session keys or exports belong in Git, public assets, build artifacts or browser storage.

This is a **published snapshot**, not a hosted enrichment worker. Future collector runs must publish a new snapshot. The UI labels the publication date; original evidence dates stay attached to their claims.

## Publish

Run from `apps/web` with production Firebase service-account credentials available in the environment:

The source directory must contain all three stores. Initialize an empty work archive with `bp-commons works stats` if no work collection has been imported yet.

```sh
python3 scripts/community-commons/export.py /private/source/data /private/export-directory
node --env-file=/private/credentials.env scripts/community-commons/publish.mjs /private/export-directory
```

The exporter uses SQLite's online backup API, including WAL pages, and streams archive compression. It removes completed temporary database copies before backing up the separate work archive. Allow disk space for the largest database plus compressed output; search/detail generation still holds the indexed records in memory. The publisher uploads, downloads and verifies every file before atomically updating the current pointer. Failed uploads leave the previous snapshot active. Resume an incomplete upload using the same export directory; verified versions cannot be overwritten. The local publish receipt records the version and verified counts. Source archives are recovery backups after publication, not a runtime dependency.

The Firestore artifact layout is an immutable snapshot store, not a general query database. `src/community-commons/store.ts` provides a server-only search/detail adapter with a 60-second index cache. Any new consuming route must apply its own authorization before calling it.

## Access

`communityCommonsConfig/datatest` contains a random salt, a 64-byte scrypt password hash (hex) and a random session secret of at least 32 bytes (hex). Provision these privately through Admin SDK; never commit a plaintext password. Rotate the session secret to revoke issued sessions (cached for at most 60 seconds).

Sessions expire after eight hours. Cookies are HttpOnly, SameSite=Strict, Secure in production, and scoped to `/datatest`. Login and logout require the same origin. Firestore transactions cap login attempts at five per IP and thirty globally per 15-minute window; unavailable limits fail closed.

Endpoints:

- `POST /datatest/api/session`: unlock using `{ "password": "…" }`.
- `DELETE /datatest/api/session`: lock this browser session.
- `GET /datatest/api/people?q=robotics&collector=developers&page=1`: search source and enriched evidence.
- `GET /datatest/api/people/{id}`: full source record, observations, relationships and enriched claims.

All data endpoints independently verify the session and use `private, no-store`. Search uses accent-insensitive literal terms across evidence fields, requires every term, ranks name matches first, and reports which fields matched. It does not infer current residence or a personal connection from publication affiliations.

## Validation

```sh
pnpm exec vitest run src/community-commons/__tests__ --coverage.enabled=false
pnpm exec tsc --noEmit -p tsconfig.json
pnpm exec eslint app/datatest src/community-commons --max-warnings=0
pnpm exec stylelint app/datatest/styles.module.css
```

## JEV relevance search

The JEV mode uses the existing `@typesafe-ai/sdk` and server-only `TYPESAFE_API_KEY`, pinned to `jev-1.13.0`. `POST /datatest/api/search` accepts `{query, collector, page}` behind the same password/session boundary and a same-origin check.

Retrieval removes common request words and ranks records by term rarity and evidence-field matches. JEV reviews at most 40 candidates in batches of ten, with two concurrent requests and no automatic retries. Only public-source evidence excerpts (at most 1,000 characters per field) and dates are sent. Private annotations and full archives are excluded. This is candidate reranking, not an exhaustive semantic scan of the collection or a query-writing LLM.

Each record gets typed `strong`, `partial` or `insufficient` relevance and a choice of an existing evidence field. Answers are validated against the same enums used to build questions. The interface shows uncertainty below 0.7 model confidence and never presents strong matches without a supporting field. Assessments do not change source facts, establish current residence or verify someone moved.

Firestore caches assessments by snapshot, exact query, collection filter, model and ranking version in `communityCommonsSearches`. A transaction reserves a one-minute lease and enforces 20 uncached searches per session and 100 globally per hour. Cache hits do not spend model calls; paging uses the same assessment. Provider failure is explicit and releases the lease, leaving Keyword search available as a separately selected mode. Rate-limit and cache collections stay behind the existing deny-all client rules.
