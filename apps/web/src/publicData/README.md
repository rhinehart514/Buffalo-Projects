# Public data boundary

`publicData` contains the smallest cross-vertical contract required to publish
trustworthy local records. It currently owns:

- stable Organization, Place, and Source identities;
- reviewed aliases for identities that cannot be reconciled safely by a
  deterministic fallback;
- the shared shape and validation of one bounded source attempt.

Jobs and Events consume this boundary but keep their own source acquisition,
record semantics, lifecycle, deduplication, publication gates, and coverage
metrics. The Map, search, APIs, feeds, and focused pages consume published
vertical records; they do not become the owner of those records.

Dependency direction:

```text
source owners
    │
    ├──> Jobs pipeline ─────┐
    └──> Events pipeline ───┤
                            │
          publicData <──────┘  identity · provenance · source-run contract
                            │
                            ▼
                  published vertical records
                            │
                 ┌──────────┼──────────┐
                 ▼          ▼          ▼
                Map       search    API / feeds
```

Do not move domain-specific rules here merely because two modules have fields
with similar names. A future public vertical should reuse this boundary only
after it has its own source-owned action, lifecycle, validation, and evidence
that it deserves to exist.

This module performs no remote I/O and grants no editing authority. Public
corrections and verified source stewardship must preserve the source ledger and
route changes through the vertical that owns the record semantics.
