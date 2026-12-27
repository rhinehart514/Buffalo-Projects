# Known traps and how to check them

Use the matching entry when investigating a failure. Follow the linked source for current behavior.

## A record can update while its owner is away

[Adoption logic](../../apps/web/src/projectRecord/adoption.ts) separates evidence beyond nightly checks from the broader evidence count. A scheduled site check can contribute to the wider count. Test a project with only nightly site checks across four weeks. Report evidence freshness separately from observed human returns.

## A search can return plenty and still fail

[Search parsing](../../apps/web/src/search/publicSearch.ts) and [request reading](../../apps/web/src/search/requestReading.ts) interpret different parts of a request. Replay a normal sentence and a terse equivalent against the same fixture. Inspect which filters were applied, what was relaxed and the first results. If the intended record exists but the wrong kind wins, investigate routing before adding sources.

## Silence has several meanings

A reader can fail, a page can omit a fact or a source can explicitly close an opportunity. Use fixtures for all three. Check the result shown to a person, the agent response and any change event. See [domain rules](../architecture.md#domain-rules).

## History can look like available work

[Project matching](../../apps/web/src/scout/openings.ts) includes historical public purchases. Preserve the year and the distinction from a current request everywhere. A past purchase cannot establish that a buyer wants another order.

## A click can come from a crawler

The [operations notes](../operations.md#status) document both missed traffic and inflated outbound counts. Check the reporting period, collection path and bot controls before comparing numbers. An opened application link alone cannot establish submission.

## Keep a correction once

When a failure repeats, capture the smallest failing example beside the code that owns it. Fix the rule and rerun the example. Add a pointer here only if a future agent would struggle to find the check across domains. Replace stale guidance when the underlying behavior changes. Keep private examples, unconfirmed research and temporary metrics out of this file.
