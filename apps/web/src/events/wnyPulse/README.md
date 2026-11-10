# WNY Pulse public source

`read.mjs` is the Events-owned anonymous reader for approved WNY Pulse calendar listings. It normalizes UTC RRULE occurrences and modified/deleted exceptions, preserves stated date behavior, and admits optional images only from explicit public hosts. It does not know about Slack, provider credentials, budgets, or publication authority.

The current website exposes an anonymous Supabase read configuration in its public bundle. This is not a documented partner API; interface changes fail closed. Only explicitly selected public event fields are read, with no account/submitter metadata or backend writes. Source acquisition/redistribution terms remain a prerequisite for a wider rollout.

Combined event search lives in `../searchRequests.mjs`; price, date, format and count rules in `../searchContract.ts` and `../searchCriteria.mjs`; duplicate identity in `../searchIdentity.mjs`; public inventory caching in `../searchCache.mjs`. The search result is independent of presentation and transport.

Private Slack operation and verification are documented in [the distribution adapter](../../distribution/slack/README.md).
