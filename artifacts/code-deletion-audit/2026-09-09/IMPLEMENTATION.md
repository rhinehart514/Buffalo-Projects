# Deletion cleanup implementation

Implemented the verified cleanup using the explicitly requested Vercel React Best Practices skill. This pass removes approximately **1,640 net source lines**, measured against per-file snapshots taken before this pass. The count includes new shared implementations and test updates, excludes the lockfile and audit artifacts, and excludes the earlier cleanup. This is a concurrently edited workspace, so the count is approximate.

## Removed

- 49 of the 50 audited unused value declarations and all 36 audited unused types, plus declarations made unused by those removals.
- The unused UI barrel, MapLoading stylesheet, and test-only FeaturedProjectProof component and test.
- Obsolete public MCP server construction, map filtering, and collector convenience wrappers. Tests now exercise the live server, field projections, and collector result APIs.
- CSS selectors reconfirmed unused in the current source before removal.
- Root Next.js and Turbo dev dependencies, plus the CLI’s redundant direct density dependency. Updated the lockfile.

## Consolidated

- Organization and space read deadlines into boundedRead, with tests for resolution, rejection, timeout, late rejection, and timer cleanup.
- Cohort deep freezing, public MCP resource formatting, interest-token signing, collector employment classification, and image metadata normalization.
- Confirmation and removal token actions retain separate wrappers and expiration policies.

Removed five broad Knip export/type exclusions. Retained a narrow portable-feed export exclusion because signed-feed verification remains an intentional capability. Existing lint baseline entries for moved normalizers and deep freezing were relocated and deduplicated; no new broad exceptions were added.

## Validation

- Web TypeScript: passed.
- Knip, including runtime orphan-file detection: passed.
- Scoped ESLint and changed web CSS Stylelint: passed.
- CLI/MCP isolated package verification and runtime package export verification: passed.
- git diff --check: passed.
- Cleanup regression tests passed, including collectors, domain projections, MCP, map filtering, token routes, and bounded reads.
- Full web suite: **298 files passed, 8 failed; 2,180 tests passed, 12 failed, 1 skipped**.

Full-suite failures concern unrelated current copy/navigation expectations in PublicMapShell, signup, ManageScreen, OrganizationIndex, authContext, Spaces, and 469 Franklin. The remaining failure is BuffaloNow’s hardcoded upcoming-event count: expected 23, received 22. These expectations were not rewritten to conceal failures.

Repository-wide lint remains blocked by a project-storage architecture violation in src/projects/encryption/store.ts and unrelated anti-slop findings. The final anti-slop report contains no findings or new suppressions attributed to this cleanup’s files.

## Live browser audit

Inspected Spaces and the early-access campaign at desktop and mobile sizes in the T3 collaborative browser. Both rendered; the campaign Work selector changed the illustration, and mobile checks found no horizontal overflow. Organizations displayed its error state. Subsequent attempts to inspect Jobs and authenticated routes repeatedly timed out. Requested that the existing T3 tab reopen Spaces, but the final request also timed out, so its final visible state could not be confirmed.

**Live audit is incomplete.** Organization detail, Jobs, and authenticated routes still need inspection when the shared browser and development server are responsive.

## Retained

Published package APIs, operational scripts, design prototypes, signed-feed verification, and remaining test-only domain functions were retained where deletion would require a product/API decision or stronger evidence. The original inventory is an audit, not proof that every listed item is safe to delete.

See implementation-files.json for files touched in this pass; the lockfile is additional. Existing concurrent changes in these files remain in place.
