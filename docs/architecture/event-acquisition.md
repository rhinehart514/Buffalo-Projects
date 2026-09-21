# Event acquisition and change history

Implementation is staged, not deployed. The collectors read source-owned public Event metadata or an explicitly configured partner feed. They do not authenticate to organizers, register attendees, fetch private calendars, execute site scripts, infer dates from cadence text, or make provider agreements.

## Supported inputs

`json-ld` reads explicitly dated Schema.org Event nodes in bounded HTML script blocks, including `@graph`, ItemList wrappers and subevents. It recognizes explicit cancellation and postponement. A timed start must include a timezone. A JSON-LD page is never treated as a complete inventory, so missing records are retained.

`buffalo-events-v1` is a small publisher-controlled input: version, explicit completeness, and events with stable ID, canonical URL, dates, organizer and venue. `complete: true` permits missing-record reconciliation only after validation. Empty complete inventories require a separate reviewed `allowEmptyComplete` configuration. Source metadata is not a claim of organizer endorsement.

Source configurations are committed in `src/data/event-collector-sources.json`, initially empty. Activating a source requires a reviewed URL, metadata-use basis and an explicit enabled flag. This initial state intentionally makes no external network calls in production. An unavailable partner permission is not an excuse to invent a working integration.

## Flow

Run `pnpm --filter @buffalo/web exec tsx scripts/refresh-events.ts` for a dry run, `--validate` for artifact validation, or `--write` for an atomic local artifact update. These commands never commit, merge or deploy. Each fetch has an exact approved host, timeout and response-size bound; redirects are rejected. Collector concurrency is limited to three.

The stored artifact retains original observation times, source health and append-only semantic changes. A failed or partial scan does not delete earlier good records or reset their observation time. Changes distinguish appearance, update, explicit cancellation and leaving a complete source inventory. Leaving an inventory is not asserted to be cancellation. Identical facts observed again do not create a false material-change event.

The existing `buffalo-events.ts` input combines curated and collected records for the existing Map, web and MCP projections. Curated source dates remain unchanged; collected records carry their own timestamps and stable source-series identity. Publication filters cancellations and real calendar dates. The publication ledger describes normalization, while the acquisition ledger records actual fetch attempts. Do not confuse them.

`/api/public/event-changes` exposes the bounded recorded history with continuation and coverage dates. No historical changes are fabricated for the period before collection began. The artifact has an explicit size ceiling; reaching it requires archival design rather than silently dropping history.

## Activation and release

Staging complete code is separate from activating collection. The current empty source registry and artifact must not be marketed as live automatic coverage. Verify one approved source, its update/cancellation behavior, canonical overlap with curated entries, and deployment provenance before enabling it. The existing Jobs deployment incident remains #50.

## References

- Schema.org Event: https://schema.org/Event
- Schema.org eventStatus: https://schema.org/eventStatus

Unit tests use synthetic metadata. Source acquisition, record normalization, change reconciliation and public publication each have separate tests. Real-source activation and production freshness must be verified separately.
