## Entry: publish the contract, then serve it over MCP

**Problem.** The zod contracts only protected Buffalo's own code. An outside agent reading events got JSON with no stated shape, and `PublishedEvent` itself was still a hand-written interface layered over the zod `EventSourceRecord`. Events had no MCP server either. Jobs had one, but it declared no output schema, so even there the shape was a promise in prose.

**Decisions.**
- `PublishedEvent`, the events snapshot, source identities, and source-ledger runs became zod schemas with inferred types. The interfaces are gone rather than kept beside the schemas. A test parses the live snapshot against `PublishedEventsSnapshotSchema`.
- `/schemas/event.json` serves `z.toJSONSchema(PublishedEventSchema)` with a `$id`. The registry in `src/composition/publicSchemas.ts` maps file name to zod schema, so publishing the job contract is one line once it exists. `buffalo.json` (`machine_context.record_schemas`) and `llms.txt` list every registered schema from that registry, so they can't drift.
- Events MCP is a sibling server at `/api/events/mcp`, not new tools on the jobs server. The jobs server's name, instructions, and privacy rules are about job seekers. The HTTP plumbing (CORS, optional org keys, quota reservation, rate limiting, stateless transport) moved into `createPublicDataMcpRoute`, and the jobs route shrank from about 150 lines to 20.
- Every events tool declares an `outputSchema`. Each event is `PublishedEventSchema.safeExtend({ detailUrl, nextDate })`, so MCP output is a superset of `/schemas/event.json` and validates against it.
- `list_event_sources` returns the snapshot's source runs plus the configured feeds. `EventFeed` became a zod schema, so the feed projection is a `.pick`, not a hand-copied type.

**Surprising findings.**
- zod 4.3 throws on `.pick()` and `.omit()` when the object has a `.refine()` (the image-triple rule on `EventSourceRecordSchema`). `.safeExtend()` works and keeps the refinement. That made the agent shape a superset instead of a trimmed projection, which turned out better: one schema validates both the web data and the MCP output.
- `z.toJSONSchema` silently drops refinements. The image rule ("imagePath, imageAlt, and imageSourceUrl come together") isn't in the published JSON Schema. The zod schema remains the real contract, and the JSON Schema is a faithful subset of it.
- The default `io: "output"` adds `additionalProperties: false` to every object, so any added field would break every strict consumer. We publish with `io: "input"` (the schema has no transforms, so both modes describe the same data), which leaves objects open. Adding a field is non-breaking; removing or renaming one is.
- Tests need no JSON Schema validator dependency. `z.fromJSONSchema` rebuilds a validator from the served document. All 74 live events pass it, and a bad `sourceUrl` or `occurrenceDates: ["soon"]` fails it.
- The MCP SDK client validates `structuredContent` against a tool's `outputSchema` only after `listTools()` has cached the validators. A test that goes straight to `callTool` checks nothing.
- There are 195 source runs for 224 input records and only 10 feeds. Source runs are keyed by source identity (host plus URL), and most curated rows are their own source. A run list is a ledger, not a coverage map, so the tool returns the feeds too.
- The first live search for "ai" returned 7 events, and only 1 was about AI. Substring matching hit "Trailblazers" and "retail". Query words now have to start a word, which leaves the 1 real match. Jobs search still uses phrase substrings.
- Before this change, neither `buffalo.json` nor `llms.txt` listed the Jobs MCP endpoint. Both now list both servers.

**Blog angle.** A type that only your own code can see is a private promise. Publishing the same zod schema as JSON Schema and as the MCP `outputSchema` turns it into a public contract. Choose open objects on purpose: the default closed schema turns every added field into a breaking change.
