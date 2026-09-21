# September 21 foundation verification

## Current result

Tested code commit: `810648f206427311c69ae59305cc0f05e30abbd0`.
Reviewed base: `30e5b08d249adb7bfb0fa409e531c5cf5bf47842`.
Working branch: `codex/buffalo-build-foundation`. Pull request: [#51](https://github.com/rhinehart514/Buffalo-Projects/pull/51).

[Public MCP contracts run 35661540375](https://github.com/rhinehart514/Buffalo-Projects/actions/runs/35661540375) completed successfully on pinned Node 24.18.0:

| Check | Observed result |
| --- | --- |
| Standalone Event calendar/source tests | 31 passed, 0 failed |
| Focused Vitest selection | 64 passed across 10 files |
| New HTTP/MCP composition tests, included above | 14 passed |
| New Event-core Vitest cases, included above | 17 passed |
| Web package TypeScript check | Passed |
| ESLint on changed protocol/Event files | Passed with zero warnings |

The focused selection includes the existing public network, public route, Jobs-only route, Event pipeline, module, timing, capability and public-index tests. It exercises the real MCP SDK and HTTP handler with synthetic source fixtures and injected publication-safe readers, not a deployed external client.

[Full CI run 35661540243](https://github.com/rhinehart514/Buffalo-Projects/actions/runs/35661540243) passed installation and the production dependency audit, but the unchanged deep release gate still stops at anti-slop findings in existing files. The new test dictionary finding from the first attempt is gone. Remaining findings are tracked in [#52](https://github.com/rhinehart514/Buffalo-Projects/issues/52).

**The PR remains draft. Full repository tests/coverage, the production build, browser/emulator acceptance and an authorized deployment are not certified by the focused success.** This documentation-only update records the tested code commit; it changes no executable behavior.

## Scope

This change organizes current product and architecture documentation, reuses the Jobs MCP tool registrations on the existing public endpoint, adds source-attributed Event reads, and repairs a clock-dependent existing Event test. It does not implement all roadmap epics, migrate data, open the private monorepo, merge or deploy production.

## Local execution

```sh
node --experimental-strip-types --experimental-test-coverage --test apps/web/scripts/event-search.test.mjs
```

Result: 31 passed, 0 failed on Node 22.16.0. Node's coverage report for `src/events/search.ts`: 100% lines, 96.83% branches, 100% functions. This is module-only coverage, not repository coverage or production validation.

Cases include Buffalo calendar dates at UTC midnight, the autumn daylight-saving transition, invalid/leap dates, inclusive ranges, cancellation/status exclusions, no invented recurrence, deterministic order, truncation, source timestamps, explicit public fields and missing IDs. An initial archived-status case failed; the exclusion was corrected and the full suite rerun successfully.

The local environment could not resolve GitHub/package hosts and did not have pnpm or the full dependency tree. GitHub CI therefore supplied the actual SDK, web typecheck and lint evidence above. No local build or browser result is claimed.

The two existing files changed behaviorally were reconstructed from the fetched base and their Git blob hashes checked before editing: `jobsMcpService.ts` matched `0400630bbec3ff7a5e698caa4322cc6719e41a43`; `app/mcp/handler.ts` matched `5fddfa1b748614f4b766ab57d5b941c24c18a190`. Jobs registration bodies were retained; the public handler delegates to the new composition factory.

## First GitHub attempt and fixes

At `a802d929131341860c05262f723e60e1c3e05f55`, [run 35660895327](https://github.com/rhinehart514/Buffalo-Projects/actions/runs/35660895327) passed all 31 standalone tests and all new HTTP/MCP and Event-core tests. Its focused selection had 63 passes and one failure: the existing public-index test expected a September 16 event to remain in the current upcoming corpus.

The follow-up replaces that expired-listing dependency with explicit source fixtures, retains the original series assertions, and adds expiry and next-occurrence assertions. It does not skip the failing test or weaken the live-corpus checks. The second run passes all 64 tests.

The first [full CI run 35660895271](https://github.com/rhinehart514/Buffalo-Projects/actions/runs/35660895271) also identified one new unsafe-dictionary type in the added protocol test. It was replaced with a concrete tool-call parameter shape. The other reported files were unchanged by this PR. No baseline, safety check or release gate was relaxed.

## Deployment and capability findings

`/mcp` already exists and serves public reads. `/api/mcp` is an organization-key-gated Discovery service. `/network-mcp` intentionally has no default OAuth adapter or command service. Protected-write contracts must not be described as operational writes.

[Jobs refresh run 35629694170](https://github.com/rhinehart514/Buffalo-Projects/actions/runs/35629694170) passed its 97 baseline focused tests and typechecks, committed a validated snapshot, then failed deployment because Vercel rejected the configured token. That run is baseline evidence, not a test of this branch. Recovery is tracked in [#50](https://github.com/rhinehart514/Buffalo-Projects/issues/50). No credential was changed or exposed.

## Remaining work

Full release-gate recovery, verified public tool-list/call behavior on an authorized deployment, and resolved release credentials remain necessary. Automatic Event acquisition, weekly-output persistence, rolling enrollment, exhibits, partner syndication and community experiments remain in #44–49. No real participant or customer data is used in the new fixtures.
