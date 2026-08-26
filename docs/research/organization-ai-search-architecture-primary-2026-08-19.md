# Organization capability search architecture: primary-source research

Date checked: 2026-08-19

This note answers a narrow planning question: what should Buffalo Projects use
to let an organization describe what people can come to it for, and let a
person find that organization through an ordinary-language request? The
planning bound is a public corpus of a few thousand organization and capability
records, not a general enterprise search product. The sources are official
vendor documentation or first-party specifications. Product recommendations
below are design inferences, not deployed behavior.

## Decision

Keep Firestore as the canonical store and use a public, versioned search
projection with deterministic filtering and ranking. Use OpenAI Structured
Outputs only to turn a person's words into a typed search intent. Do not ask a
model to decide what is true, and do not put a model between a source claim and
its citation.

For a few thousand records, this is the right first system:

1. A published organization capability is a small, structured public record
   with an owner, source URL, action, location or service area, availability,
   and a checked/expiry date.
2. A Firestore-backed public projection contains only records that are safe to
   search anonymously. A cached deterministic lexical scorer handles exact
   names, terms, locations, filters, and no-result behavior.
3. If an evaluation set shows a real semantic-recall gap, add OpenAI
   `text-embedding-3-small` vectors to that projection and use Firestore vector
   search as a second retrieval lane. Merge lexical and vector results in the
   application, then apply the same hard filters and source/freshness checks.
4. Retrieve records first. Any optional answer wording is generated only from
   the retrieved records and their source references.

Do not buy or operate Algolia, Typesense, Meilisearch, OpenSearch, or Elastic
for the initial corpus. They are derived indexes, not better sources of truth.
If the evidence later requires an external engine, Typesense is the strongest
default for portability and transparent hybrid retrieval; Algolia is the best
managed alternative when its relevance analytics and pricing are worth it.
Meilisearch fits a self-hosted, low-cost preference. OpenSearch or Elastic fit
an existing enterprise search platform or materially larger, multi-domain
security and scale needs, not this first experiment.

The strategic experiment is therefore not “which search vendor wins?” It is
whether organizations can supply useful, source-backed capability records and
whether people find a real next action. Search software should stay reversible
until that behavior is proven.

## Why the corpus changes the answer

The current Map already has a server-side, source-bounded natural-language
search path: a structured query interpretation is followed by deterministic
ranking over public items. See [`publicSearchAi.ts`](../../apps/web/src/map/publicSearchAi.ts),
[`publicSearchImplementation.ts`](../../apps/web/src/map/publicSearchImplementation.ts),
and the [`/api/map/search` handler](../../apps/web/app/api/map/search/handler.ts).
The public item shape already carries source name, source URL, freshness, and
an action/detail path in [`map/types.ts`](../../apps/web/src/map/types.ts).

That is a valuable boundary. An organization capability can become another
source-attributed public item without turning Buffalo Projects into a generic
directory or allowing an organization to purchase rank. At a few thousand
records, a separate search cluster would add synchronization, access-control,
freshness, and operational work before we know whether the new records are
useful.

## Recommended architecture

### 1. Keep the source model separate from the search document

Use Firestore for the records that require ownership and revision history. A
minimal shape is:

```text
Organization
  stable identity, public name, website, public contact/action

OrganizationCapability
  organizationId
  plain-language title and description
  who it helps, what situation it addresses, action URL
  place/service area, mode, language, availability
  publicationStatus, visibility, owner, reviewedAt
  sourceRefs, checkedAt, expiresAt, revision

CapabilitySource
  source URL and name, source type, observed claim, checkedAt, reviewer

OrganizationSearchDocument
  public denormalized fields, normalized terms, revision
  embedding, embeddingModel, embeddingDimensions, embeddingInputHash
```

The last object is a derived projection. It must not contain Firebase UIDs,
private drafts, owner email addresses, raw partner notes, access tokens, or
individual search history. Store one search document per public capability or
public offering rather than one long organization blob. A person can then find
the useful thing and see the organization responsible for it.

The organization-facing prompt should be ordinary and constrained:

> What do you want people in Buffalo or Western New York to come to you for?

The editor can help turn that sentence into a title, situation, audience,
action, area, and source, but the organization must review the resulting
claim. “We know about housing” is a weak search record; “free first-time
homebuyer workshops in Buffalo; register at …; next session …” is an
answerable capability. The editor should show what will be public and what is
still a draft.

### 2. Use publication and freshness as hard gates

An organization submitting a capability is not the same as Buffalo Projects
endorsing it. Keep at least these states explicit:

- draft: visible to the submitting organization only;
- submitted: awaiting validation or human review;
- published: eligible for public search;
- stale: still attributable, but the checked date has expired;
- withdrawn: excluded from public search while retaining a revision/audit
  record.

On every publish or correction, write a new revision, update the public
projection, and enqueue embedding/index work idempotently. An index failure
must not lose the Firestore record. A deleted or withdrawn capability should
be removed from the projection or marked excluded before the next query.

The result should return claim-level evidence, not just an organization name:

```text
organization, capability, why it matched, next action,
source name + URL, checked date, availability/freshness label
```

This lets the agent say “this organization lists X, last checked on Y” rather
than upgrading a self-description into a Buffalo Projects fact. If several
sources disagree, show the conflict or omit the claim; do not hide it in a
similarity score.

### 3. Query in two distinct stages

**Interpretation.** Send only the public query text to a model when useful.
OpenAI’s [Structured Outputs guide](https://developers.openai.com/api/docs/guides/structured-outputs)
says a supplied JSON Schema can make model output adhere to a typed shape and
supports explicit refusals. Use that for fields such as:

```json
{
  "situation": "looking for a place to learn basic woodworking",
  "requestedCapability": "beginner woodworking instruction",
  "area": "Buffalo",
  "mode": "in person",
  "audience": "beginner",
  "timeConstraint": null
}
```

The parser may suggest synonyms, but it must not create an organization,
availability, credential, price, or partnership. If the model is unavailable,
the local parser and exact terms still produce a useful result.

**Retrieval and ranking.** Apply hard gates first: `published`, `public`,
current area/status, and any explicit user constraints. Then run:

- a deterministic lexical lane over the cached public projection for names,
  exact capability terms, locations, actions, and filters; and
- optionally, a semantic lane over the same projection using Firestore vector
  search.

Merge the top results using an application-owned rank-fusion function (for
example, reciprocal rank fusion), then apply deterministic tie-breakers:
source quality, current checked date, exact area match, exact capability term,
and stable record ID. Keep the match explanation inspectable enough to debug.

Firestore’s [vector search documentation](https://firebase.google.com/docs/firestore/vector-search)
supports a vector field, `findNearest`, additional `where` prefilters, and
Node.js client access. It currently documents a maximum embedding dimension of
2048, a maximum of 1000 returned documents for the relevant edition, no
real-time snapshot listeners for vector search, and only server-side client
libraries including Node.js. Those limits fit a few thousand records if each
query retrieves a bounded top-N and the application handles fusion. They are a
reason to keep a lexical fallback and not make vector search the sole path.

Generate an embedding for the normalized public capability text at publish
time, not for private drafts or raw user queries stored for later. OpenAI’s
[embeddings guide](https://developers.openai.com/api/docs/guides/embeddings)
describes embeddings as relatedness representations, recommends cosine-style
similarity, and documents `text-embedding-3-small` with a default 1536-length
vector plus a configurable dimensions parameter. Store the model, dimensions,
input hash, and projection revision beside the vector so a model change can be
backfilled and evaluated rather than silently mixing vector spaces.

### 4. Keep answer generation downstream of retrieval

The public API should return structured result records and source references.
If a short natural-language answer is useful, generate it from those records
with a schema that requires result IDs and source URLs. Never ask a model to
search its memory for Buffalo organizations, and never answer first and attach
citations afterward.

OpenAI’s [File Search documentation](https://developers.openai.com/api/docs/guides/tools-file-search)
does provide hosted semantic-plus-keyword search over uploaded files, metadata
filters, and file citations. That is useful for a private document corpus, but
it is the wrong canonical catalog here: a capability is a structured,
frequently revised public record with an action, owner, status, and per-claim
freshness. File Search would add a second hosted corpus whose update,
permission, and record-shape semantics Buffalo Projects would still have to
wrap. Keep it as a possible internal research tool, not as the public
organization index.

### 5. Make privacy explicit at every boundary

Public search should read a public projection, not query a mixed collection and
hope the search engine filters correctly. Firestore’s
[security rules documentation](https://firebase.google.com/docs/firestore/security/rules-query)
states that rules are not filters: a query is allowed only if the complete
result set satisfies the rules. Its [insecure-rules guidance](https://firebase.google.com/docs/firestore/security/insecure-rules)
also notes that server client libraries bypass Firestore Security Rules and use
IAM instead. The server route therefore needs explicit publication filtering,
authorization, validation, and safe serialization even when rules exist.

For OpenAI API calls, the [data-controls documentation](https://developers.openai.com/api/docs/guides/your-data)
says API data is not used to train models by default, while abuse-monitoring
logs may retain content for up to 30 days and files/vector stores can persist.
That is acceptable for public query and published capability text when the
retention boundary is understood. Do not send private organization drafts,
individual contact details, or sensitive partnership notes to a hosted model;
use a local embedding model or omit the field if that becomes necessary.

## Option comparison

The cost column describes the shape of the system, not a procurement quote.
Prices and plan entitlements were checked on 2026-08-19 and can change.

| Option | Lexical / semantic fit | Provenance, freshness, privacy | Operations and cost | Decision for this corpus |
| --- | --- | --- | --- | --- |
| **Firestore + deterministic scorer + Structured Outputs** | Excellent exact terms, filters, no-result control; Structured Outputs parses intent but is not retrieval | Easiest: source fields and publication state remain in the canonical record; public projection is explicit | Lowest new surface; existing Firestore/API work, plus model calls only when interpretation helps | **Use now** |
| **Firestore vector search** | Good semantic lane with `findNearest`; hybrid requires app-side lexical/vector fusion; prefilters supported | Strong because the vector is beside a public projection and can be hydrated from Firestore; no listener support and bounded result limits | Low infrastructure; embedding API cost plus Firestore reads/index maintenance. Firestore pricing documents one read per 100 kNN index entries for vector search | **Add behind evaluation** |
| **Algolia** | Mature keyword/filter/facet/typo search; NeuralSearch combines keyword and vector, but its guide requires uploaded data/events and documents a minimum event volume for activation | Index copies fields; source URLs and checked dates must be carried and synced. A search-only key can expose every record in the exposed index unless secured/scoped | Managed service; search and record-based pricing. The current pricing page lists a free tier, paid request/record usage, and NeuralSearch under a higher plan | **Do not start here; use when managed relevance analytics justify recurring spend** |
| **Typesense** | Strong fit: built-in or external embeddings, keyword + semantic hybrid, configurable rank fusion, filters, and distance thresholds | Scoped search keys and `include_fields`/`filter_by` help, but the derived index still needs an idempotent source sync | Hosted clusters charge for cluster hours/bandwidth rather than per search/record; open-source binary is portable between cloud and self-hosting | **Best external fallback** |
| **Meilisearch** | Excellent typo-tolerant lexical search; hybrid `semanticRatio` explicitly trades keyword against semantic ranking; multiple embedders supported | Tenant tokens and scoped filters help public access; source/freshness still belong in the projection and sync job | Cloud starts with a small monthly tier and usage/resource billing; self-hosting avoids license spend but adds operations | **Good self-host/low-cost fallback, not yet needed** |
| **OpenSearch** | Powerful hybrid pipelines, score normalization, rank fusion/RRF, and an explain mode; more tuning surface than needed | DLS/FLS can enforce document/field access, but a public projection remains simpler and safer | Managed service charges for instances/storage/transfer; self-hosting is an operating project | **Only if an existing AWS/OpenSearch platform or enterprise boundary requires it** |
| **Elasticsearch / Elastic** | Full-text plus vector in one request; `semantic_text` and RRF make a capable hybrid path | DLS/FLS and roles are mature, but more authorization machinery is not a reason to mix private and public records | Hosted/serverless resource or compute-unit billing; licensing and operating choices are substantial | **Only if already an Elastic customer or scale/security needs are proven** |
| **OpenAI embeddings** | A model primitive, not a search engine; useful semantic lane for Firestore or another index | Input and model metadata are under application control; hosted API retention/privacy must be considered | Token-priced API plus local/index storage; batch at publish time and cache by input hash | **Use selectively with Firestore vectors** |
| **OpenAI File Search** | Hosted semantic + keyword file retrieval with citations and metadata filters | File/vector-store lifecycle is a second corpus; less control over structured capability revisions and per-field freshness | Hosted tool cost and storage/retention; minimal index operations but high product-boundary mismatch | **Do not use as the public catalog** |

### What the official documentation implies

**Firestore is sufficient but not a full-text product.** Firestore’s vector
search gives the needed semantic primitive, but standard Firestore does not
provide a general full-text ranking API. Its [Enterprise text search](https://firebase.google.com/docs/firestore/enterprise/text-search)
requires the Enterprise edition, and the [pipeline search stage](https://firebase.google.com/docs/firestore/pipelines/stages/transformation/search)
is documented as Preview/Pre-GA with limited support. Do not move to Enterprise
or a Preview pipeline merely to avoid writing a small deterministic scorer.

**Algolia is the most polished managed search product, not the best first
decision.** Its [NeuralSearch mode](https://www.algolia.com/doc/api-reference/api-parameters/mode)
combines keyword and semantic scores and its analytics can expose no-result and
click behavior. But [search-only API key guidance](https://www.algolia.com/doc/guides/security/api-keys)
warns that exposed keys make the entire exposed index discoverable, and its
NeuralSearch documentation makes event and plan assumptions that do not match
a new, low-volume Buffalo capability catalog.

**Typesense is the most credible later escape hatch.** Its
[hybrid vector documentation](https://typesense.org/docs/30.0/api/vector-search.html)
describes keyword-plus-semantic rank fusion, configurable weighting, and
filters. Its [access-control documentation](https://typesense.org/docs/guide/data-access-control.html)
supports action-restricted keys and scoped search keys. Its hosted service
documents a fixed cluster-hour/bandwidth cost shape, while the
[FAQ](https://typesense.org/docs/guide/faqs.html) documents cloud/self-host
portability. Those are good migration properties when a derived index becomes
necessary.

**Meilisearch is a reasonable low-operations alternative with a different
tradeoff.** Its [semantic-versus-hybrid guide](https://www.meilisearch.com/docs/capabilities/hybrid_search/advanced/semantic_vs_hybrid)
exposes `semanticRatio`, making the relevance compromise legible. Its
[embedder configuration](https://www.meilisearch.com/docs/capabilities/hybrid_search/how_to/configure_rest_embedder)
supports external providers and its [security overview](https://www.meilisearch.com/docs/capabilities/security/overview)
supports tenant tokens. It is attractive if Buffalo Projects explicitly wants
to operate a small self-hosted service; adding it now still creates a sync and
reliability boundary.

**OpenSearch and Elastic are capability-rich platforms.** OpenSearch’s
[hybrid search](https://docs.opensearch.org/latest/vector-search/ai-search/hybrid-search/index/)
uses normalization or score-ranker pipelines and has
[hybrid explanations](https://docs.opensearch.org/latest/vector-search/ai-search/hybrid-search/explain/).
Elastic’s [hybrid search guide](https://www.elastic.co/docs/solutions/search/hybrid-search)
uses full-text plus vector retrieval and recommends RRF, while
[`semantic_text`](https://www.elastic.co/guide/en/elasticsearch/reference/current/semantic-text.html)
automates parts of embedding and chunking. Their flexibility is valuable when
the platform is already present; it is not free flexibility for a few thousand
public records.

## Evaluation before adding semantic or external search

Build a local, versioned golden set before choosing a backend. Start with 100
to 200 hand-judged queries across:

- exact organization and capability names;
- ordinary situation language and synonyms;
- area, neighborhood, mode, language, and availability constraints;
- beginner or audience qualifiers;
- no-result and ambiguous requests;
- stale, withdrawn, duplicate, and conflicting source cases; and
- prompt-injection or unsupported-claim text in organization submissions.

For each query, record acceptable organizations/capabilities, acceptable
source claims, and the required next action. Compare the current deterministic
path, Firestore-vector semantic retrieval, and hybrid fusion in shadow mode.
Track Recall@3, MRR or NDCG, no-result precision, citation/source coverage,
source-link validity, stale-result rate, p95 latency, and cost per search. A
semantic hit that cannot explain its source is not a successful result.

The following are proposed decision gates, not industry facts:

- Add the Firestore vector lane only if hybrid improves judged Recall@3 by at
  least 10 percentage points on situation-language queries without a material
  regression in citation coverage, freshness, or latency.
- Consider an external engine after the public projection exceeds roughly
  5,000 published capability records or 10,000 indexed documents, cached
  Firestore retrieval exceeds the agreed p95 latency budget (proposed starting
  point: 500 ms), search volume approaches roughly 100,000 requests per month,
  or the product needs typo tolerance, facets, analytics, geo ranking, or
  independent partner catalogs that the local scorer cannot responsibly carry.
- Re-test the baseline before migrating. A larger corpus alone is not enough if
  the actual query set remains simple.

When a migration is earned, keep Firestore authoritative and dual-run the new
index in shadow mode. Backfill by stable capability ID and revision, compare
the golden set and live-safe aggregate metrics, then make the external engine
an optimization with a Firestore/deterministic fallback. Never make a vendor
index the only copy of a source-backed organization claim.

## Strategic product implications

The software can open partnership doors by making useful facts legible, not by
promising organizations preferential placement:

1. Give an organization a small, clear editor to publish “what people can come
   to us for,” with an action and source for each capability.
2. Show a preview of the exact public card and example questions it should
   answer before publication.
3. Let people find an organization through a situation, then return the
   organization's own next action and the date its claim was checked.
4. Offer organizations aggregate, privacy-preserving demand themes only after
   there is enough traffic to avoid exposing an individual's search. Never
   expose a person's query history to an organization by default.
5. Use the resulting evidence to invite concrete collaborations: a workshop,
   a place, a tool, a referral, a source verification, or a follow-through
   commitment. A listing is useful only when it leads somewhere.

This keeps the campaign honest: joining creates a reviewable public presence,
not membership, endorsement, an application pipeline, or ownership of people’s
projects. It also gives Buffalo Projects a repeatable proof loop: capability
submitted, claim reviewed, person found it, person took an action, and the
organization kept the information current.

## Clear non-recommendations

- Do not put a general-purpose LLM over the entire Firestore corpus and call
  its answer a directory. The model has no authority over current availability
  or source truth.
- Do not use OpenAI File Search as the canonical public organization catalog.
  It is file retrieval, not the ownership, revision, action, and claim model
  this product needs.
- Do not immediately add Algolia, Typesense, Meilisearch, OpenSearch, or
  Elastic. Each introduces a derived-index synchronization and privacy
  boundary before search quality or partner value is proven.
- Do not move to Firestore Enterprise text search or a Preview pipeline just
  to obtain full-text behavior for a few thousand records.
- Do not index private drafts, Firebase UIDs, personal contact information,
  raw partner notes, or individual queries.
- Do not let an organization buy rank or call a self-submitted capability an
  official Buffalo Projects recommendation.
- Do not answer first and attach citations later. Retrieval and claim/source
  references must precede wording.

## Primary sources

### Firestore and Firebase

- [Firestore vector search](https://firebase.google.com/docs/firestore/vector-search)
- [Firestore pricing](https://firebase.google.com/docs/firestore/pricing)
- [Firestore Enterprise text search](https://firebase.google.com/docs/firestore/enterprise/text-search)
- [Firestore pipeline search stage](https://firebase.google.com/docs/firestore/pipelines/stages/transformation/search)
- [Firestore security rules and queries](https://firebase.google.com/docs/firestore/security/rules-query)
- [Firestore server-library security boundary](https://firebase.google.com/docs/firestore/security/insecure-rules)
- [Firebase Search with Algolia extension](https://firebase.google.com/products/extensions)

### OpenAI

- [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs)
- [Embeddings](https://developers.openai.com/api/docs/guides/embeddings)
- [Embeddings API reference](https://developers.openai.com/api/reference/ruby/resources/embeddings/methods/create)
- [File Search](https://developers.openai.com/api/docs/guides/tools-file-search)
- [Vector-store search reference](https://developers.openai.com/api/reference/typescript/resources/vector_stores/methods/search)
- [API data controls](https://developers.openai.com/api/docs/guides/your-data)

### Managed and open-source search engines

- [Algolia NeuralSearch](https://www.algolia.com/doc/guides/ai-relevance/neuralsearch/get-started)
- [Algolia search mode and ranking](https://www.algolia.com/doc/api-reference/api-parameters/mode)
- [Algolia API-key security](https://www.algolia.com/doc/guides/security/api-keys)
- [Algolia pricing](https://www.algolia.com/pricing)
- [Typesense hybrid/vector search](https://typesense.org/docs/30.0/api/vector-search.html)
- [Typesense data access control](https://typesense.org/docs/guide/data-access-control.html)
- [Typesense cloud billing](https://cloud-help.typesense.org/article/billing-process)
- [Typesense cloud/self-host FAQ](https://typesense.org/docs/guide/faqs.html)
- [Meilisearch hybrid ranking](https://www.meilisearch.com/docs/capabilities/hybrid_search/advanced/semantic_vs_hybrid)
- [Meilisearch REST embedders](https://www.meilisearch.com/docs/capabilities/hybrid_search/how_to/configure_rest_embedder)
- [Meilisearch security](https://www.meilisearch.com/docs/capabilities/security/overview)
- [Meilisearch pricing](https://www.meilisearch.com/pricing)
- [OpenSearch hybrid search](https://docs.opensearch.org/latest/vector-search/ai-search/hybrid-search/index/)
- [OpenSearch hybrid explanations](https://docs.opensearch.org/latest/vector-search/ai-search/hybrid-search/explain/)
- [OpenSearch document-level security](https://docs.opensearch.org/latest/security/access-control/document-level-security)
- [Amazon OpenSearch Service pricing](https://aws.amazon.com/opensearch-service/pricing/)
- [Elastic hybrid search](https://www.elastic.co/docs/solutions/search/hybrid-search)
- [Elastic semantic text](https://www.elastic.co/guide/en/elasticsearch/reference/current/semantic-text.html)
- [Elastic field-level security](https://www.elastic.co/guide/en/elasticsearch/reference/current/field-level-security.html)
- [Elastic pricing](https://www.elastic.co/cloud/pricing)

## Uncertainty and evidence boundary

This is a planning recommendation checked against first-party documentation on
2026-08-19. Vendor pricing, plan gates, model defaults, regional Firestore
availability, and preview status can change; re-check them before procurement
or implementation. The thresholds in the evaluation section are proposed
Buffalo Projects decision rules, not claims made by the vendors. No semantic
quality, partner demand, public usefulness, or production performance is proven
by this note. Those require the organization editor, a representative public
corpus, the golden-set evaluation, and real user outcomes.
