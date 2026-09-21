# September 21 foundation verification

## Scope

Reviewed base: `30e5b08d249adb7bfb0fa409e531c5cf5bf47842`.
Working branch: `codex/buffalo-build-foundation`.

This change organizes current product and architecture documentation, reuses the Jobs MCP tool registrations on the existing public endpoint, and adds source-attributed Event reads. It does not implement all roadmap epics, migrate data, open the private monorepo, merge or deploy production.

## Executed locally

Command:

```sh
node --experimental-strip-types --experimental-test-coverage --test apps/web/scripts/event-search.test.mjs
```

Result: **31 passed, 0 failed** on Node 22.16.0. Node's coverage report for `src/events/search.ts`: 100% lines, 96.83% branches, 100% functions. This is focused coverage, not repository coverage or production validation. Repository CI targets its pinned Node 24.18.0.

Cases include Buffalo calendar dates at UTC midnight, the autumn daylight-saving transition, invalid/leap dates, inclusive ranges, cancellation/status exclusions, no invented recurrence, deterministic order, truncation, source timestamps, explicit public fields and missing IDs. An initial archived-status case failed; the exclusion was corrected and the full 31-case suite rerun successfully.

The two existing files changed behaviorally were reconstructed from the fetched base and their Git blob hashes checked before editing: `jobsMcpService.ts` matched `0400630bbec3ff7a5e698caa4322cc6719e41a43`; `app/mcp/handler.ts` matched `5fddfa1b748614f4b766ab57d5b941c24c18a190`. Jobs registration bodies were retained; the public handler delegates to the new composition factory.

## Added, not locally executed

Vitest suites exercise Event core behavior and the real public HTTP/MCP composition, including compatibility with the Jobs-only factory. The Public MCP contracts workflow runs these alongside the standalone tests and web typecheck. Existing full CI remains unchanged.

The local execution environment could not resolve GitHub/package hosts and did not have pnpm or the repository dependency tree installed. Full typecheck, lint, SDK/HTTP tests, repository coverage, Next build and browser/emulator tests were therefore not run locally. Consult the PR's checks before merging; authored tests are not passing tests until executed.

## Repository and release findings

`/mcp` already exists and serves public reads. `/api/mcp` is an organization-key-gated Discovery service. `/network-mcp` intentionally has no default OAuth adapter or command service. Earlier planning language that implied all protected writes were already operational must not be used as a release claim.

[Jobs refresh run 35629694170](https://github.com/rhinehart514/Buffalo-Projects/actions/runs/35629694170) passed its 97 focused tests and typechecks, committed a validated snapshot, then failed deployment because Vercel rejected the configured token. That run is baseline evidence, not a test of this branch. Recovery is tracked in [#50](https://github.com/rhinehart514/Buffalo-Projects/issues/50).

## Remaining acceptance

Passing branch CI, verified public tool-list/call behavior on an authorized deployment, and resolved release credentials are still needed. Automatic Event acquisition, weekly-output persistence, rolling enrollment, exhibits, partner syndication and community experiments remain in #44–49. No real participant or customer data is used in the new test fixtures.

## First GitHub CI run

For `a802d929131341860c05262f723e60e1c3e05f55`, [Public MCP contracts](https://github.com/rhinehart514/Buffalo-Projects/actions/runs/35660895327) executed all 31 standalone tests successfully on pinned Node 24.18.0. Vitest passed the 14 new HTTP/MCP tests and 17 new Event-core cases. Across the focused selection it reported 63 passed and one failed: an existing public-index test required a September 16 event to remain in the current upcoming corpus.

The follow-up replaces that expired-listing dependency with explicit source fixtures, retains the original series assertions, and adds assertions for expiry and the next occurrence. It does not skip the failing test or weaken the live-corpus checks.

[Full CI](https://github.com/rhinehart514/Buffalo-Projects/actions/runs/35660895271) passed dependency installation and the production audit, then stopped in the anti-slop ratchet. One new test dictionary type is corrected to a concrete tool-call shape in the follow-up. Findings in unchanged files are tracked in [#52](https://github.com/rhinehart514/Buffalo-Projects/issues/52). No baseline or release gate was relaxed. Typecheck, full suite, build and browser acceptance remain unverified until subsequent checks execute.
