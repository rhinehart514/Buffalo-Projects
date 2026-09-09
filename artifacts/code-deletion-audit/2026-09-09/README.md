# Code deletion inventory — September 9, 2026

Read-only audit of the working tree after the previous 327-line cleanup. No product source was changed in this pass. Existing uncommitted work was included in the scan; interest, map navigation, and 469 Franklin changes are still in progress and must be rechecked before deletion.

## Results

- **50 unused web value exports** across 19 files, found with the usual export exemptions removed and checked against repository identifier references.
- **36 unused web exported types**; deleting types reduces API surface, not runtime bundle size.
- **35 additional functions with identifier references only in their own declarations and tests**. Some are manifest contracts or operational helpers; these are review candidates, not automatic deletions.
- **142 lines of unimported map-loading CSS** and an **86-line unimported UI barrel**.
- **35 local CSS class candidates** in 9 modules, after excluding detected global/vendor selectors and URL fragments.
- **26 duplicate function-body groups**, plus five highly similar early-access files. Identical function bodies can still use different captured variables.
- **Three dependency candidates**: root `turbo`, root `next`, and the CLI’s direct `@buffalo/density` development dependency.
- No unused files reported by the configured Knip web/workspace/campaign runs; explicit entry points and tooling reachability explain why this does not mean every implementation is needed.

## Recommended deletion order

1. Remove the unimported loading stylesheet and UI barrel, then remove their obsolete Knip entry/exclusion references.
2. Remove the 50 unused value declarations below, preserving canonical implementations behind aliases and rechecking schemas/types made unused by the deletions.
3. Remove the test-only project-proof component and obsolete MCP factory after updating their tests to cover the live replacements.
4. Consolidate token handling, bounded reads, collector helpers, and MCP response serialization. Preserve each caller’s behavior and avoid cross-package dependencies for trivial helpers.
5. Clean up the local CSS candidates after inspecting their relevant routes and states in the T3 browser.
6. Decide whether to retain signed feeds, design studies, the unused component-library surfaces, standalone campaign deployment, and manual tooling.

## Complete unused value-export inventory

The analysis included tests. These are not merely values without a production caller: Knip found no consumer of these exports in its analyzed graph. Repository searches found only their declaration for most names; common names such as `getSpace` have unrelated methods/local functions elsewhere. Delete the declaration listed here, not unrelated namesakes. Public behavior still needs regression checks before a deletion is accepted. Aliases should be removed without deleting their canonical target.

| File | Unused exports |
|---|---|
| [apps/web/src/organizations/contracts.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/organizations/contracts.ts:26>) | `ORGANIZATION_MODULE_VERSION`, `parseOrganizationCreateInput`, `parseOrganizationUpdateInput` |
| [apps/web/src/organizations/publicIndex.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/organizations/publicIndex.ts:256>) | `getPublicOrganizationByIdOrSlug` |
| [apps/web/src/organizations/policy.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/organizations/policy.ts:304>) | `canTransitionOrganizationLifecycle`, `canTransitionOrganizationStewardship`, `isOrganizationOperation`, `hasOrganizationSubject` |
| [apps/web/src/cohorts/capabilities.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/cohorts/capabilities.ts:360>) | `createParticipant`, `respondToSpaceRequest`, `createPrivateCohort`, `readPrivateCohort`, `getPublicCohort`, `requestCohortSpace`, `exportCohort` |
| [apps/web/src/cohorts/contracts.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/cohorts/contracts.ts:9>) | `COHORT_CONTRACT_VERSION`, `parseCohortRecord`, `parseCohortParticipant`, `parseCohortGrant`, `parseCohortInvitation`, `parseCohortMeeting`, `parseCohortRevision` |
| [apps/web/src/cohorts/policy.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/cohorts/policy.ts:240>) | `assertGrantActive`, `assertPublicCohortSummary` |
| [apps/web/src/cohorts/projections.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/cohorts/projections.ts:145>) | `projectPublicParticipantDisplay`, `serializePublicCohortSummary`, `isPrivateCohortProjection` |
| [apps/web/src/cohorts/repository.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/cohorts/repository.ts:298>) | `RevisionConflictError` |
| [apps/web/src/organizations/projections.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/organizations/projections.ts:304>) | `projectOrganizationPublic` |
| [apps/web/src/spaces/projections.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/spaces/projections.ts:217>) | `renderSpaceObject` |
| [apps/web/src/networkMcp/authorization.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/networkMcp/authorization.ts:209>) | `parseNetworkScopes` |
| [apps/web/src/networkMcp/commands.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/networkMcp/commands.ts:26>) | `commandRequestIdSchema`, `commandPreviewTtlSecondsSchema`, `parseNetworkMcpCommand`, `fingerprintNetworkCommand`, `publicImpactForNetworkCommand` |
| [apps/web/src/networkMcp/portable.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/networkMcp/portable.ts:144>) | `digestNetworkExport`, `verifySignedNetworkFeed`, `NETWORK_PORTABLE_MEDIA_TYPES` |
| [apps/web/src/networkMcp/contracts.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/networkMcp/contracts.ts:698>) | `networkMcpResourceUri`, `NETWORK_OPEN_SOURCE_BOUNDARY` |
| [apps/web/src/spaces/repository.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/spaces/repository.ts:30>) | `SPACE_INVITATIONS_SUBCOLLECTION`, `spaceCollection`, `getSpace`, `getSpaceBySlug`, `getSpaces` |
| [apps/web/src/cohorts/manifest.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/cohorts/manifest.ts:225>) | `COHORT_MODULE_MANIFEST` |
| [apps/web/src/organizations/manifest.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/organizations/manifest.ts:165>) | `ORGANIZATION_MODULE_MANIFEST` |
| [apps/web/src/spaces/manifest.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/spaces/manifest.ts:113>) | `SPACE_MODULE_MANIFEST` |
| [apps/web/src/networkMcp/annotations.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/networkMcp/annotations.ts:30>) | `NETWORK_MCP_TOOL_ANNOTATIONS` |

Specific consequences: `createParticipant` and `respondToSpaceRequest` are unused rejection-only stubs. Current routes enforce invitation acceptance and use the authoritative Space request queue. `verifySignedNetworkFeed` belongs to the unwired signed-feed subsystem discussed below. The singular manifest constants are aliases, not the live module manifests themselves. `getSpace`, `getSpaceBySlug`, and `getSpaces` are unused free-function wrappers; keep the repository methods used by current callers.

## Complete unused type-export inventory

| File | Unused exported types |
|---|---|
| [apps/web/src/organizations/contracts.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/organizations/contracts.ts:180>) | `OrganizationIdentityResolutionSetV1`, `OrganizationPublicReadSourceV1` |
| [apps/web/src/organizations/policy.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/organizations/policy.ts:271>) | `OrganizationLifecycleTransition` |
| [apps/web/src/cohorts/contracts.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/cohorts/contracts.ts:68>) | `CohortVisibility`, `CohortMeetingSummaryV1`, `CohortNotificationPermission`, `CohortGrantStatus`, `CohortInvitationStatus`, `CohortMeetingStatus`, `CohortMeetingProvider` |
| [apps/web/src/networkMcp/authorization.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/networkMcp/authorization.ts:12>) | `NetworkGrantStatus` |
| [apps/web/src/networkMcp/commands.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/networkMcp/commands.ts:111>) | `NetworkCommandAuthorization`, `NetworkCommandDependencies` |
| [apps/web/src/networkMcp/portable.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/networkMcp/portable.ts:46>) | `NetworkExportRecord`, `NetworkFeedPayload` |
| [apps/web/src/networkMcp/contracts.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/networkMcp/contracts.ts:75>) | `PublicSource`, `PublicSpaceSummary`, `PublicCohortSummary`, `PublicNetworkResource`, `PublicOrganizationCard`, `NetworkCommandGrantRole`, `NetworkOpenSourceBoundary`, `NetworkId`, `NetworkSlug`, `NetworkGrantChange` |
| [apps/web/src/spaces/contracts.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/spaces/contracts.ts:135>) | `SpaceInvitationV1` |
| [apps/web/src/spaces/publicIndex.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/spaces/publicIndex.ts:22>) | `PublicSpaceStatus`, `SpaceOperatorRole`, `BuffaloProjectsSpaceRole`, `SpaceTechnologyCapability`, `PublicSpaceSession` |
| [apps/web/src/embeds/contracts.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/embeds/contracts.ts:45>) | `EmbedTheme`, `EmbedLocale` |
| [apps/web/src/networkMcp/auth.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/networkMcp/auth.ts:30>) | `VerifiedAccessTokenClaims`, `ProtectedResourceMetadata`, `VerifiedTokenProvider` |

Do not confuse these with runtime-only Knip type warnings: many runtime-only warnings are types used inside their own module and must remain. Also retain published schema-package types unless a public API change is intended.

## Functions retained only by tests or contract checks

This supplemental identifier scan catches functions hidden by test imports. It is conservative about same-named identifiers but does not resolve dynamic string-based invocation. The evidence JSON lists each referencing test. A test proves behavior, not that a production caller exists; operational and manifest contracts still count as legitimate uses.

| Function | Location | Disposition |
|---|---|---|
| `organizationClaimRequestId` | [apps/web/src/organizations/claimRequests.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/organizations/claimRequests.ts:666>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |
| `canReadOrganization` | [apps/web/src/organizations/policy.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/organizations/policy.ts:208>) | manifest/manifest-validation boundary; retain unless its contract is intentionally revised |
| `canEditOrganization` | [apps/web/src/organizations/policy.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/organizations/policy.ts:223>) | manifest/manifest-validation boundary; retain unless its contract is intentionally revised |
| `compileObjectInspector` | [apps/web/src/queries/projectField.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/queries/projectField.ts:471>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |
| `eventsAtPublicSpace` | [apps/web/src/spaces/eventLinkage.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/spaces/eventLinkage.ts:26>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |
| `findOperatorSpaceProjection` | [apps/web/src/spaces/capabilities.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/spaces/capabilities.ts:72>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |
| `readSpace` | [apps/web/src/spaces/capabilities.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/spaces/capabilities.ts:171>) | manifest/manifest-validation boundary; retain unless its contract is intentionally revised |
| `createSpace` | [apps/web/src/spaces/capabilities.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/spaces/capabilities.ts:185>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |
| `findSpaceAtPlace` | [apps/web/src/spaces/capabilities.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/spaces/capabilities.ts:497>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |
| `findSpaceRecord` | [apps/web/src/spaces/capabilities.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/spaces/capabilities.ts:502>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |
| `isSpaceRecord` | [apps/web/src/spaces/contracts.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/spaces/contracts.ts:671>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |
| `runProjectFieldEvaluationSuite` | [apps/web/src/evals/projectField/evaluator.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/evals/projectField/evaluator.ts:442>) | evaluation harness; operational decision, not dead product code |
| `generateProjectSecret` | [apps/web/src/projects/encryption/envelope.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/projects/encryption/envelope.ts:74>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |
| `importProjectSecret` | [apps/web/src/projects/encryption/envelope.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/projects/encryption/envelope.ts:78>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |
| `resubscribeCohortInterest` | [apps/web/src/incubator/interest.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/incubator/interest.ts:284>) | interest flow is being edited; recheck after in-flight changes; retain removal-token verification for issued links |
| `generateCohortInterestRemovalToken` | [apps/web/src/incubator/interestToken.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/incubator/interestToken.ts:23>) | interest flow is being edited; recheck after in-flight changes; retain removal-token verification for issued links |
| `parseEmbedMessage` | [apps/web/src/embeds/contracts.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/embeds/contracts.ts:308>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |
| `extractJsonLdJobPostings` | [apps/web/src/jobs/collectors/jsonld.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/jobs/collectors/jsonld.ts:454>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |
| `collectJsonLdJobs` | [apps/web/src/jobs/collectors/jsonld.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/jobs/collectors/jsonld.ts:519>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |
| `collectLeverJobs` | [apps/web/src/jobs/collectors/lever.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/jobs/collectors/lever.ts:266>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |
| `collectGreenhouseJobs` | [apps/web/src/jobs/collectors/greenhouse.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/jobs/collectors/greenhouse.ts:267>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |
| `collectWorkdayJobs` | [apps/web/src/jobs/collectors/workday.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/jobs/collectors/workday.ts:300>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |
| `fetchText` | [apps/web/src/jobs/collectors/http.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/jobs/collectors/http.ts:502>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |
| `isSafeUrl` | [apps/web/src/jobs/urlSafety.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/jobs/urlSafety.ts:291>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |
| `assertCanActivateCohort` | [apps/web/src/cohorts/policy.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/cohorts/policy.ts:182>) | manifest/manifest-validation boundary; retain unless its contract is intentionally revised |
| `isPublicCohortSummaryProjection` | [apps/web/src/cohorts/projections.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/cohorts/projections.ts:210>) | manifest/manifest-validation boundary; retain unless its contract is intentionally revised |
| `createSignedNetworkFeed` | [apps/web/src/networkMcp/portable.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/networkMcp/portable.ts:208>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |
| `validateNetworkCommitBinding` | [apps/web/src/networkMcp/commands.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/networkMcp/commands.ts:227>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |
| `allowDemoContent` | [apps/web/src/utils/env.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/utils/env.ts:268>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |
| `getGeminiApiKey` | [apps/web/src/utils/env.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/utils/env.ts:332>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |
| `validateEnvironment` | [apps/web/src/utils/env.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/utils/env.ts:456>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |
| `setErrorReporter` | [apps/web/src/utils/logger.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/utils/logger.ts:15>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |
| `filterPublicMapItems` | [apps/web/src/map/publicMap.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/map/publicMap.ts:1153>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |
| `createPublicBuffaloMcpServer` | [apps/web/src/map/publicMcp.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/map/publicMcp.ts:230>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |
| `FeaturedProjectProof` | [apps/web/src/components/public/PublicProofSurfaces.tsx](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/components/public/PublicProofSurfaces.tsx:40>) | test-only identifier references; review manifests, operational contracts, and tests before deletion |

High-value findings:

- [apps/web/src/components/public/PublicProofSurfaces.tsx](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/components/public/PublicProofSurfaces.tsx:40>) contains an 83-line `FeaturedProjectProof` component used only by its own tests. The live Project page imports only `PublicProofVisibility` from the file. Move/retain that type and delete the component, props, and now-unused imports.
- [apps/web/src/map/publicMcp.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/map/publicMcp.ts:230>) contains a 42-line `createPublicBuffaloMcpServer` factory used only by `app/mcp/route.test.ts`. The live MCP handler creates `createPublicNetworkMcpServer` instead. Remove the obsolete factory and its dedicated instructions; make route tests exercise the live handler. Keep `findWhatMatters`, which is used by the live public network server.
- [apps/web/src/map/publicMap.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/map/publicMap.ts:1153>) contains `filterPublicMapItems`, referenced only in its tests. Its private `projectItemForLayers` helper is also duplicated by the live field projection. Deleting the unused filter may remove the need to consolidate that duplicate.
- [apps/web/src/utils/env.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/utils/env.ts:456>) contains a test-only `validateEnvironment` aggregator. Review its private validation chain as a unit; do not remove live environment getters or the separately wired build-time environment verifier.
- Collector wrappers such as `collectLeverJobs` and `collectGreenhouseJobs` have test-only references while operational collection uses their result-returning counterparts. Verify the collector registry, then remove the unused convenience wrappers and retarget tests.

## Whole files and component-library surfaces

| Candidate | Evidence and action |
|---|---|
| [apps/web/app/(map)/MapLoading.module.css](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/(map)/MapLoading.module.css>) | 142 lines; no importers. The current map `loading.tsx` uses `FullPageLoader`. Delete the stylesheet. |
| [apps/web/src/components/ui/index.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/components/ui/index.ts>) | 86 lines; no importers found. Knip explicitly treats this barrel as an entry point. Delete the barrel and its stale Knip configuration references; keep direct-imported components. |
| [apps/web/src/components/ui/ChoiceCard.tsx](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/components/ui/ChoiceCard.tsx>) | 173 lines; references are in Cosmos, stories/studies, tests, or the unused barrel. Keep if these are intentional design-library assets; removing them also requires changing those consumers. |
| [apps/web/src/components/ui/toggle.tsx](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/components/ui/toggle.tsx>) | 31 lines; references are in Cosmos, stories/studies, tests, or the unused barrel. Keep if these are intentional design-library assets; removing them also requires changing those consumers. |
| [apps/web/src/components/ui/toggle-group.tsx](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/components/ui/toggle-group.tsx>) | 121 lines; references are in Cosmos, stories/studies, tests, or the unused barrel. Keep if these are intentional design-library assets; removing them also requires changing those consumers. |
| [apps/web/src/components/ui/Switch.tsx](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/components/ui/Switch.tsx>) | 52 lines; references are in Cosmos, stories/studies, tests, or the unused barrel. Keep if these are intentional design-library assets; removing them also requires changing those consumers. |
| [apps/web/src/components/ui/tabs.tsx](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/components/ui/tabs.tsx>) | 92 lines; references are in Cosmos, stories/studies, tests, or the unused barrel. Keep if these are intentional design-library assets; removing them also requires changing those consumers. |

## CSS candidates

These local class names have no static class access in the importing TS/TSX/JS/JSX files. This does not establish that an entire selector block can be removed: a comma-separated selector may include a live class. Preserve the live selector and its declarations. Rules with dynamic style-object access, global selectors, map-library classes, and CSS URL fragments were not promoted to this list.

| Stylesheet | Candidate local classes |
|---|---|
| [campaigns/early-access/app/styles.module.css](</Users/jacobrhinehart/Desktop/Buffalo-Projects/campaigns/early-access/app/styles.module.css>) | `desktopBreak`, `expectation` |
| [campaigns/early-access/app/SourceSketch.module.css](</Users/jacobrhinehart/Desktop/Buffalo-Projects/campaigns/early-access/app/SourceSketch.module.css>) | `replay` |
| [apps/web/src/map/MapIntroduction.module.css](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/map/MapIntroduction.module.css>) | `spaceImage`, `cohortPreview` |
| [apps/web/src/map/MapNavigation.module.css](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/map/MapNavigation.module.css>) | `label`, `detail` |
| [apps/web/app/(authenticated)/manage/Workbench.module.css](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/(authenticated)/manage/Workbench.module.css>) | `previewLabel`, `grid` |
| [apps/web/app/(authenticated)/app/WorkIndex.module.css](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/(authenticated)/app/WorkIndex.module.css>) | `discovery`, `discoveryLink`, `discoveryLinks`, `skills`, `collectionNav` |
| [apps/web/app/(public)/organizations/Organizations.module.css](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/(public)/organizations/Organizations.module.css>) | `futureNote` |
| [apps/web/app/(public)/spaces/Spaces.module.css](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/(public)/spaces/Spaces.module.css>) | `actions`, `primaryAction`, `secondaryAction`, `spaceDirectory`, `featured`, `featureMain`, `spaceName`, `spaceSummary`, `principles`, `capabilities`, `requirements`, `principle`, `capability`, `requirement`, `capabilityHeader`, `availability`, `requirementNumber`, `split`, `stream` |
| [apps/web/app/(public)/organizations/[slug]/OrganizationRecord.module.css](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/(public)/organizations/[slug]/OrganizationRecord.module.css>) | `focus` |

`MapIntroduction` and `MapNavigation` are in-flight user changes. Recheck their consumers after that work settles. Preserve `:global(.sr-only)`, MapLibre classes, and `bp-selection-*`/`ui-segment-*` global selectors; the initial lexical scan intentionally retains these in raw evidence so the exclusions are visible.

## All exact function-body duplication groups

Bodies were compared as TypeScript scanner tokens, preserving string literals and ignoring whitespace/comments. Minimum size: eight body lines. This is a candidate list, not an instruction to build a generic abstraction for every match. Type signatures and captured module variables can differ. Approximate clone detection and arbitrary repeated statement blocks were not exhaustive.

| Group | Locations | Judgment |
|---|---|---|
| 1 | [SourceDetails — campaigns/early-access/app/SourceSketch.tsx](</Users/jacobrhinehart/Desktop/Buffalo-Projects/campaigns/early-access/app/SourceSketch.tsx:207>)<br>[SourceDetails — apps/web/app/(public)/early-access/SourceSketch.tsx](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/(public)/early-access/SourceSketch.tsx:218>) | Part of the larger duplicate campaign surface; deployment/product decision first. |
| 2 | [boundedOrganizationRead — apps/web/src/organizations/capabilities.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/organizations/capabilities.ts:50>)<br>[boundedRead — apps/web/src/spaces/publicResolver.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/spaces/publicResolver.ts:66>) | Strong consolidation: preserve timeout settlement, timer cleanup, and late-rejection handling. |
| 3 | [page — apps/web/app/api/cohort-interest/unsubscribe/[token]/route.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/api/cohort-interest/unsubscribe/[token]/route.ts:19>)<br>[page — apps/web/app/api/cohort-interest/confirm/[token]/handler.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/api/cohort-interest/confirm/[token]/handler.ts:24>) | Share response rendering only; preserve distinct confirmation/removal handlers. Confirmation is currently being edited. |
| 4 | [resolveVariable — tools/oxlint/anti-slop/rules/no-module-mocking.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/tools/oxlint/anti-slop/rules/no-module-mocking.ts:7>)<br>[resolveVariable — tools/oxlint/anti-slop/rules/no-known-value-widening.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/tools/oxlint/anti-slop/rules/no-known-value-widening.ts:29>)<br>[resolveVariable — tools/oxlint/anti-slop/shared/reflect-method.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/tools/oxlint/anti-slop/shared/reflect-method.ts:3>) | Share only if it reduces net code without coupling unrelated modules. |
| 5 | [noStoreJson — apps/web/app/api/invites/[token]/route.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/api/invites/[token]/route.ts:17>)<br>[noStoreJson — apps/web/app/api/builder/projects/[projectId]/co-owners/route.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/api/builder/projects/[projectId]/co-owners/route.ts:12>)<br>[noStoreJson — apps/web/app/api/builder/projects/[projectId]/ownership/route.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/api/builder/projects/[projectId]/ownership/route.ts:24>) | Share only if it reduces net code without coupling unrelated modules. |
| 6 | [resourceContents — apps/web/src/networkMcp/server.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/networkMcp/server.ts:125>)<br>[publicResourceContents — apps/web/app/mcp/publicNetwork.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/mcp/publicNetwork.ts:630>) | Share schema-validated MCP serialization; preserve public/protected authorization boundaries. |
| 7 | [projectFieldItemForLayers — apps/web/src/map/projections.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/map/projections.ts:119>)<br>[projectItemForLayers — apps/web/src/map/publicMap.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/map/publicMap.ts:1187>) | Prefer deleting the test-only legacy filter branch; the live field projection remains. |
| 8 | [EventsMapPage — apps/web/app/(map)/events/page.tsx](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/(map)/events/page.tsx:53>)<br>[JobsMapPage — apps/web/app/(map)/jobs/page.tsx](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/(map)/jobs/page.tsx:47>) | Keep route wrappers: same body text, different imported page data/configuration. |
| 9 | [generateCohortInterestConfirmationToken — apps/web/src/incubator/interestConfirmationToken.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/incubator/interestConfirmationToken.ts:23>)<br>[generateCohortInterestRemovalToken — apps/web/src/incubator/interestToken.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/incubator/interestToken.ts:23>) | Same signing mechanics; distinct action and expiry. Removal issuance currently has test-only references; recheck the interest-flow edits first. |
| 10 | [opportunityKindFromEmployment — apps/web/src/jobs/collectors/jsonld.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/jobs/collectors/jsonld.ts:299>)<br>[opportunityKindFromEmployment — apps/web/src/jobs/collectors/lever.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/jobs/collectors/lever.ts:88>) | Share only if it reduces net code without coupling unrelated modules. |
| 11 | [parameterAnnotation — tools/oxlint/anti-slop/rules/no-object-parameters.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/tools/oxlint/anti-slop/rules/no-object-parameters.ts:17>)<br>[parameterAnnotation — tools/oxlint/anti-slop/rules/no-unknown-parameters.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/tools/oxlint/anti-slop/rules/no-unknown-parameters.ts:14>) | Share only if it reduces net code without coupling unrelated modules. |
| 12 | [bytesFor — apps/web/src/services/artifactParserService.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/services/artifactParserService.ts:346>)<br>[chunkBytes — apps/web/src/jobs/collectors/responseBody.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/jobs/collectors/responseBody.ts:91>) | Share only if it reduces net code without coupling unrelated modules. |
| 13 | [slugPart — apps/web/src/organizations/publicIndex.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/organizations/publicIndex.ts:26>)<br>[fallbackOrganizationSlug — apps/web/src/queries/buffaloNow.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/queries/buffaloNow.ts:154>) | Share only if it reduces net code without coupling unrelated modules. |
| 14 | [normalizeImageProvenance — apps/web/src/jobs/normalize.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/jobs/normalize.ts:640>)<br>[imageProvenance — apps/web/src/jobs/collectors/http.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/jobs/collectors/http.ts:142>) | Share only if it reduces net code without coupling unrelated modules. |
| 15 | [invokedAsBin — apps/cli/src/index.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/cli/src/index.ts:203>)<br>[invokedAsBin — apps/mcp/src/index.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/mcp/src/index.ts:29>) | Small cross-package duplicate; a new dependency may cost more than these lines. Preserve independent package entry behavior. |
| 16 | [freezeDeep — apps/web/src/cohorts/export.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/cohorts/export.ts:25>)<br>[freezeDeep — apps/web/src/cohorts/projections.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/cohorts/projections.ts:86>) | Share only if it reduces net code without coupling unrelated modules. |
| 17 | [deepFreeze — packages/module-contracts/src/index.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/packages/module-contracts/src/index.ts:506>)<br>[deepFreeze — packages/projection-contracts/src/index.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/packages/projection-contracts/src/index.ts:339>) | Small cross-package duplicate; a new dependency may cost more than these lines. Preserve independent package entry behavior. |
| 18 | [normalizeImageReviewState — apps/web/src/jobs/normalize.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/jobs/normalize.ts:653>)<br>[imageReviewState — apps/web/src/jobs/collectors/http.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/jobs/collectors/http.ts:155>) | Share only if it reduces net code without coupling unrelated modules. |
| 19 | [monogram — apps/web/app/(public)/b/[handle]/components/RecordBento.tsx](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/(public)/b/[handle]/components/RecordBento.tsx:860>)<br>[monogram — apps/web/app/(public)/b/[handle]/components/RecordCard.tsx](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/(public)/b/[handle]/components/RecordCard.tsx:356>) | Share only if it reduces net code without coupling unrelated modules. |
| 20 | [referencedAliasName — tools/oxlint/anti-slop/rules/no-unknown-type-aliases.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/tools/oxlint/anti-slop/rules/no-unknown-type-aliases.ts:5>)<br>[referencedAliasName — tools/oxlint/anti-slop/rules/no-unknown-returns.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/tools/oxlint/anti-slop/rules/no-unknown-returns.ts:16>) | Share only if it reduces net code without coupling unrelated modules. |
| 21 | [joinForBrief — apps/mcp/src/discovery.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/mcp/src/discovery.ts:693>)<br>[joinHuman — packages/scanner/src/scan.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/packages/scanner/src/scan.ts:440>) | Small cross-package duplicate; a new dependency may cost more than these lines. Preserve independent package entry behavior. |
| 22 | [copy — apps/web/app/(authenticated)/app/settings/sections/WebhookSourceCard.tsx](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/(authenticated)/app/settings/sections/WebhookSourceCard.tsx:21>)<br>[copy — apps/web/app/(authenticated)/app/settings/sections/SourcesSection.tsx](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/(authenticated)/app/settings/sections/SourcesSection.tsx:48>) | Share only if it reduces net code without coupling unrelated modules. |
| 23 | [isHttpUrl — apps/web/scripts/verify-env.mjs](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/scripts/verify-env.mjs:152>)<br>[isHttpUrl — apps/web/src/lib/evidenceBindings.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/lib/evidenceBindings.ts:30>) | Share only if it reduces net code without coupling unrelated modules. |
| 24 | [stableHash — apps/web/src/organizations/publicIndex.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/organizations/publicIndex.ts:39>)<br>[stableHash — apps/web/src/publicData/identity.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/publicData/identity.ts:68>) | Share only if it reduces net code without coupling unrelated modules. |
| 25 | [secretKey — apps/web/src/incubator/interestConfirmationToken.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/incubator/interestConfirmationToken.ts:6>)<br>[secretKey — apps/web/src/incubator/interestToken.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/incubator/interestToken.ts:6>) | Share only if it reduces net code without coupling unrelated modules. |
| 26 | [rotate — artifacts/469-franklin-card/viewer.js](</Users/jacobrhinehart/Desktop/Buffalo-Projects/artifacts/469-franklin-card/viewer.js:76>)<br>[rotate — artifacts/469-franklin-card/model-only.js](</Users/jacobrhinehart/Desktop/Buffalo-Projects/artifacts/469-franklin-card/model-only.js:102>) | Artifact-specific duplication; preserve while those deliverables remain in use. |

## Larger near-duplicates and capability decisions

**Early-access deployments.** The standalone campaign and the main-app page contain five similar files. The standalone site has its own Next version, server helpers, API route, and deployment context. Sharing the source is possible; deleting either site requires deciding which URL/deployment remains.

| Main app and campaign | Line similarity | Lines in each copy |
|---|---|---|
| [apps/web/app/(public)/early-access/styles.module.css](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/(public)/early-access/styles.module.css>)<br>[campaigns/early-access/app/styles.module.css](</Users/jacobrhinehart/Desktop/Buffalo-Projects/campaigns/early-access/app/styles.module.css>) | 78.9% | 299 / 446 |
| [apps/web/app/(public)/early-access/sources.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/(public)/early-access/sources.ts>)<br>[campaigns/early-access/app/sources.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/campaigns/early-access/app/sources.ts>) | 88.4% | 121 / 121 |
| [apps/web/app/(public)/early-access/SourceSketch.module.css](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/(public)/early-access/SourceSketch.module.css>)<br>[campaigns/early-access/app/SourceSketch.module.css](</Users/jacobrhinehart/Desktop/Buffalo-Projects/campaigns/early-access/app/SourceSketch.module.css>) | 97.2% | 418 / 413 |
| [apps/web/app/(public)/early-access/SourceSketch.tsx](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/(public)/early-access/SourceSketch.tsx>)<br>[campaigns/early-access/app/SourceSketch.tsx](</Users/jacobrhinehart/Desktop/Buffalo-Projects/campaigns/early-access/app/SourceSketch.tsx>) | 95.4% | 276 / 265 |
| [apps/web/app/(public)/early-access/screen.tsx](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/(public)/early-access/screen.tsx>)<br>[campaigns/early-access/app/screen.tsx](</Users/jacobrhinehart/Desktop/Buffalo-Projects/campaigns/early-access/app/screen.tsx>) | 88.2% | 248 / 242 |

**Signed network feeds.** [apps/web/src/networkMcp/portable.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/src/networkMcp/portable.ts:148>) has about 180 lines of feed schemas, signing, verification, and supporting types. No runtime caller found; signing is referenced only by a privacy test, and verification has no caller. Delete this unit if the capability is not intended. Keep the live network export parsing and its sensitive-data checks. Removing the feed unit also removes the need to count the unused verifier separately.

**Token flow.** The 90-line confirmation and 90-line removal token modules duplicate their key lookup, HMAC, payload decoding, clock checks, and timing-safe comparison. Confirmation expires after 48 hours; removal after 365 days. Never collapse the action distinction or invalidate already-issued removal links merely because issuance is currently test-only.

**Design studies.** These routes explicitly reject production requests; deleting their source requires deciding that the studies are no longer needed:

| Directory | TS/TSX/CSS lines, including tests |
|---|---|
| [apps/web/app/(public)/design/experience-study](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/(public)/design/experience-study>) | 1664 |
| [apps/web/app/(public)/design/organizations-start](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/(public)/design/organizations-start>) | 1605 |
| [apps/web/app/(public)/design/release-sections](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/(public)/design/release-sections>) | 927 |
| [apps/web/app/(public)/design/rocket-loading](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/app/(public)/design/rocket-loading>) | 9 |

Together these four directories contain 4,205 lines at the audit snapshot. `frontier-lab`, `layout-lab`, and `network-launch` also contain study code but do not have the same blanket production rejection; do not treat them as dead routes. Removing active routes is a product decision even when there are no source imports of the route files.

## Dependencies, scripts, and tooling

| Item | Evidence | Action |
|---|---|---|
| Root `turbo` | Knip flags it; no Turbo config or invoking command found. | Strong dependency deletion candidate. Regenerate lockfile and run CI scripts. |
| Root `next` | Knip flags it; app and campaign declare their own Next dependency; no root script imports `next/*`. | Remove the root declaration after verifying root build/verification commands still resolve the app-owned installation. |
| CLI `@buffalo/density` | No direct CLI imports. Density remains used through `@buffalo/core`, and MCP imports it directly. | Remove only the CLI’s direct development dependency; keep the package and actual consumers. |
| Root `oxlint` | Knip flags it, but `scripts/lint-workspace.mjs` and the anti-slop runner invoke the binary. | False positive; retain. |
| Web depcheck findings | Tailwind PostCSS, coverage, resolver, PostCSS integration, Cosmos plugin, and animation CSS are convention/config consumers. | No web dependency deletion confirmed by this pass; do not use the raw depcheck list as a removal list. |
| `buffaloResources` in MCP constants | Only re-exported by the published MCP entry; no in-repo consuming import. | Public API review; do not silently remove an exported package surface. |
| Published schema types | Workspace scan finds types without in-repo consumers. | External consumers cannot be ruled out; retain unless a versioned API change is intended. |

Scripts with no other file mentioning their basename:

| Script | Disposition |
|---|---|
| [apps/web/scripts/e2ee-verify-local.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/scripts/e2ee-verify-local.ts>) | Manual local encryption audit/verification. No automatic caller; operational decision. |
| [apps/web/scripts/generate-events-data.mjs](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/scripts/generate-events-data.mjs>) | Retain: documented internally as the CSV-to-runtime event artifact generator. Lack of an external invocation is not dead-code evidence. |
| [apps/web/scripts/snapshot-43north-jobs.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/scripts/snapshot-43north-jobs.ts>) | Manual collector snapshot utility. Check whether jobs refresh fully replaces the needed export before deletion. |
| [apps/web/scripts/e2ee-audit-local.ts](</Users/jacobrhinehart/Desktop/Buffalo-Projects/apps/web/scripts/e2ee-audit-local.ts>) | Manual local encryption audit/verification. No automatic caller; operational decision. |
| [artifacts/experience-study-2026-09-06/audit.cjs](</Users/jacobrhinehart/Desktop/Buffalo-Projects/artifacts/experience-study-2026-09-06/audit.cjs>) | Manual/artifact tool; no in-repo invocation found. Confirm the operational deliverable is retired before removal. |
| [artifacts/experience-study-2026-09-06/failures.cjs](</Users/jacobrhinehart/Desktop/Buffalo-Projects/artifacts/experience-study-2026-09-06/failures.cjs>) | Manual/artifact tool; no in-repo invocation found. Confirm the operational deliverable is retired before removal. |
| [artifacts/469-franklin-card/model-only.js](</Users/jacobrhinehart/Desktop/Buffalo-Projects/artifacts/469-franklin-card/model-only.js>) | New untracked artifact in active work; do not delete. |

The `.autoresearch` runner/server/config and 469 Franklin Blender/film/build scripts are independently executable tools. Their lack of runtime imports does not establish that they are obsolete. Generated assets and research datasets were not classified as unused based solely on filenames. Old `.next-*/types` tsconfig includes are cleanup candidates only after retiring the corresponding local review servers.

## Validation required when implementing

- Re-run full and runtime Knip with the relevant ignore exemptions removed, plus type checking and lint for touched files. Keep a targeted exemption only when a documented consumer requires it.
- Preserve authorization checks in live paths; unused policy wrappers and test-only validation helpers are not substitutes for proving the active path still enforces the rule.
- Use existing cohort, organization, space, MCP, collector, token, and HTTP tests. Move obsolete-factory tests to live adapters rather than preserving dead implementations just to keep tests green.
- Token tests must cover cross-action rejection, expiration, malformed payloads, and signature verification. Bounded-read tests must cover success, timeout, rejection, and late rejection.
- Audit CSS/component deletions in the T3 collaborative browser on relevant desktop/mobile routes, loading/detail/error states, keyboard interactions, and focus behavior.
- For dependency removals, run package builds and existing CLI/MCP smoke/package verification.
- Re-scan after each batch because removing a declaration can make its supporting types, imports, schemas, and tests newly unused.

## Scope, evidence, and limitations

Scanned 1,675 nonignored repository files for inventory/reference purposes, including 1,206 JS/TS source files, and 48 CSS modules. The source scan included web, CLI, MCP, workspace packages, custom lint tools, scripts, campaign, artifact source, and `.autoresearch`. It excluded dependency trees, ignored build output, and the generated `output/` directory. Python artifact scripts were inventoried as files/tools, not subjected to TypeScript symbol analysis. Tests were read/analyzed but not executed because this pass changed no implementation.

Methods: Knip full web scan with export exemptions removed; runtime scan; multi-workspace scan with entry exports included; campaign scan; class/enum-member scan; depcheck; source-token duplicate detection; supplemental import reachability; identifier references; CSS module import/access analysis; manual caller/configuration checks. The root workspace and campaign scans reported no unused files; class/enum-member scanning reported no findings. The custom graph intentionally surfaces framework/config entry false positives, which were reviewed rather than promoted to deletion recommendations.

This is a comprehensive static inventory, not proof that every possible deletion has been found. External package consumers, dynamic string dispatch, operating procedures outside the repository, live traffic to routes, unpublished local work, CSS strings assembled at runtime, and unreachable branches inside otherwise-live functions require additional evidence. Raw runtime-export findings contain many internal-use and test-only symbols; they are not all deletable. Counts across categories overlap and must not be added into a promised line-saving total.

Evidence files are stored next to this report: `inventory.json`, Knip results/configurations, supplemental graph/reference/CSS summaries, and the audit scripts used to reproduce the custom scans. None of the audit scripts mutates product source. The scripts assume the repository root is the working directory and write their intermediate results to `/tmp`.

Implementation status: [implemented cleanup and verification](IMPLEMENTATION.md).
