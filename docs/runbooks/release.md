# Release and recovery

A branch, merge, deployment and public verification are separate steps. Never mark a capability live from a commit alone.

## Before merge

Record the reviewed head/base SHAs and inspect the complete diff. Run existing lint, typecheck, unit/contract tests, coverage, production build, emulator rules and relevant browser journeys. Use the pinned lockfile. A targeted success does not excuse a failed full release gate. Existing failures are recorded with provenance, not hidden by baseline changes or disabled assertions.

Review owner/public data boundaries, source attribution, migrations, rollback and runtime configuration. A new external source also needs an approved acquisition path and redistribution terms. Public MCP additions need a protocol test and a production tool-list/call check after deployment.

## Deployment authorization

Merging may trigger an existing release workflow. Only an authorized maintainer approves production promotion. Never copy credentials into issues or prompts, print tokens, repair access by granting broader scopes, or deploy an unrelated unreleased branch as an incident shortcut.

Verify the target project/domain, the intended application SHA and expected data snapshot timestamp. A working homepage is insufficient: inspect the affected route, API and MCP output. Record whether the verified endpoint is preview or production.

## Known September 21 blocker

[Jobs refresh run 35629694170](https://github.com/rhinehart514/Buffalo-Projects/actions/runs/35629694170) collected data, passed 97 focused tests and both relevant typechecks, and committed `30e5b08d249adb7bfb0fa409e531c5cf5bf47842`. Vercel then rejected the deployment token. Track recovery in [#50](https://github.com/rhinehart514/Buffalo-Projects/issues/50).

An authorized maintainer must repair the configured credential through the approved secret-management interface, then verify the intended release. Do not make this workflow green with `continue-on-error` or by removing deployment. Its current changed-only deployment condition also needs an explicit retry policy when the snapshot is unchanged after an earlier failed deploy.

## Rollback

Record the last verified application release and source snapshot separately. Revert only the reviewed change or restore a known-good deployment under release authorization. Do not delete owner data or overwrite a newer source observation to hide a failure. An old snapshot served during recovery must retain its real timestamp and stale status.

A release report states what changed, what passed, what failed, what remains unavailable, and which concrete public behavior was verified. Historical test counts and manually reviewed code are not substitutes for that report.
