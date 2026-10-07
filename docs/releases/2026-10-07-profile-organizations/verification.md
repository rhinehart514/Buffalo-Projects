# Profile and organization integration

Status: complete local implementation and acceptance; prepared for release review. No push, merge, deployment, production writes or real email authorized.

Objective: complete the full profile and organization map from October 7, including the expanded editor and every existing flow. Implementation, test coverage, rendered behavior and delivery are separate evidence.

## Acceptance inventory

| Requirement                                                                   | Required evidence                                                                                                                                                                                                                                          | Current evidence                                                                |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| First approved claimant becomes owner; later claimants remain stewards        | Transaction/concurrency and idempotency tests; owner controls visible                                                                                                                                                                                      | Passed local acceptance: full gate plus applicable HTTP/UI evidence below.      |
| Add organization → approve → activate → publish                               | Local persisted journey and public read                                                                                                                                                                                                                    | Passed local acceptance: full gate plus applicable HTTP/UI evidence below.      |
| Existing profile can finish join                                              | Route and rendered join regression                                                                                                                                                                                                                         | Passed local acceptance: full gate plus applicable HTTP/UI evidence below.      |
| Optional vouch field can remain empty                                         | Rendered submit and route acceptance                                                                                                                                                                                                                       | Passed local acceptance: full gate plus applicable HTTP/UI evidence below.      |
| Request/list/revoke vouch links; received vouches                             | Project/skill entry controls and local witness journey                                                                                                                                                                                                     | Passed local acceptance: full gate plus applicable HTTP/UI evidence below.      |
| Unverified members read workspace; every write requires verified email        | Authenticated route matrix and rendered read-only state                                                                                                                                                                                                    | Passed local acceptance: full gate plus applicable HTTP/UI evidence below.      |
| Second claimant can submit while a claim is pending                           | Claim screen and route regression                                                                                                                                                                                                                          | Passed local acceptance: full gate plus applicable HTTP/UI evidence below.      |
| Invitations email, resend and copy fallback                                   | Injected mail delivery/failure tests, token rotation/expiry and acceptance; no real email                                                                                                                                                                  | Passed local acceptance: full gate plus applicable HTTP/UI evidence below.      |
| Skills suggestions, confirm/reject/undo, three audiences, public/JSON/preview | Source-revalidation/privacy tests and rendered flows                                                                                                                                                                                                       | Passed local acceptance: full gate plus applicable HTTP/UI evidence below.      |
| Skills failures preserve job matches                                          | Route failure regression and rendered degraded state                                                                                                                                                                                                       | Passed local acceptance: full gate plus applicable HTTP/UI evidence below.      |
| All profile fields editable                                                   | Save/read tests and rendered editor: bio, links, theme, open to, availability, roles, school/year, AI tools, metric, discovery, directory                                                                                                                  | Passed local acceptance: full gate plus applicable HTTP/UI evidence below.      |
| Directory opt-out and private profiles excluded                               | Public directory tests                                                                                                                                                                                                                                     | Passed local acceptance: full gate plus applicable HTTP/UI evidence below.      |
| Share token works in preview image; no-store/noindex                          | OG route/token tests                                                                                                                                                                                                                                       | Passed local acceptance: full gate plus applicable HTTP/UI evidence below.      |
| Project briefs and organization relationship lifecycle                        | Propose/confirm/update/deliver/accept/request-changes/withdraw; authority tests and local journey                                                                                                                                                          | Passed full lifecycle HTTP acceptance and full gate.                            |
| Public Built for credits on profile, project and organization                 | Both-side opt-in and withdrawal/private-source tests; rendered projection                                                                                                                                                                                  | Passed local acceptance: full gate plus applicable HTTP/UI evidence below.      |
| Jobs and matching briefs in For you                                           | Public/open brief filtering, own-work matching, failure isolation, correct take-on link; rendered list                                                                                                                                                     | Passed matching/failure tests, real brief journey and desktop/mobile rendering. |
| Profile order: Identity, Proof, Projects, For you, Room                       | Rendered desktop/mobile and reading order                                                                                                                                                                                                                  | Passed local acceptance: full gate plus applicable HTTP/UI evidence below.      |
| P1–P13 existing flows                                                         | Join, home, editor, visibility/token replacement, preview, public page/owner tools, project page, JSON, witness vouch, request/revoke, admin moderation, account deletion constraints                                                                      | Passed local acceptance: full gate plus applicable HTTP/UI evidence below.      |
| O1–O7 and management existing flows                                           | Directory, public page, offering redirect/deadline, corrections, JSON/embed, claim/add; overview, information preview/publish, offering lifecycle, calendar source/admin approval, connections/embed, team roles/remove/accept, activation/withdraw/export | Passed local acceptance: full gate plus applicable HTTP/UI evidence below.      |

Additional accepted structure recovered from original thread position31: Home “this week” includes both builder and organization decisions, pending owner vouch requests and briefs; personal navigation Home/Projects/Profile/Settings; public profile/preview Identity → Proof → Projects excluding private recommendations; project Log/Asks/Goals/Organizations/Vouches; organization Briefs & offerings; consistent sharing labels. These are required scope, not optional follow-ups. Current source implements them; final combined acceptance follows below.

## Working artifacts

Integration: `/Users/jacobrhinehart/Desktop/bp-pp-integration`, branch `feat/profile-org-integration`, base `f8f9019c6`.
Independent branches: `fix/org-ownership`, `fix/profile-vouches`, `feat/shown-skills-v2`, `feat/project-organizations-v2`, `feat/org-invite-email`. Existing root WIP remains separate.

## Historical checkpoints

The following dated sections preserve earlier scope, failures and next actions; the final acceptance section supersedes their pending status.

## October 7 local checks

Pinned Node 24.18.0 and pnpm 10.33.4; frozen-lockfile installation completed without dependency changes.

- `pnpm --filter @buffalo/web exec vitest run src/organizations/briefMatches.test.ts app/api/builder/briefs/route.test.ts`: 7 tests passed. Covers matching, expired/non-project offerings, weak overlap, exact connect URL, caller-only input, authentication before reads, no-store, rate limiting and explicit public-read failure.
- `pnpm --filter @buffalo/web typecheck`: passed on the initial integration working tree, before other branches are integrated.
- `pnpm lint:anti-slop`: passed its ratchet; 1,615 inherited findings remain. This is not a clean lint claim.
- `git diff --check`: passed.

The collaborative browser opened successfully. No application journey has run yet. Public brief reading uses the existing public offerings projection, but persisted lifecycle/withdrawal and rendered recommendation evidence remain pending. Initial matching uses shared words in the caller's projects/introduction; confirmed-skill composition remains to be integrated. These focused checks do not establish the combined release gate.

Local integration commit: `8ee68e7ca` (brief recommendations and this inventory). The first commit hook rejected two missing braces in the new handler; corrected them, then reran under pinned Node 24. The full web ESLint pre-commit check and commit-message check passed. No hook was bypassed. This result applies to the initial integration slice, not the other in-progress branches.

Existing T3 task IDs retained for continuation:

- Org fixes: `node:delegated-task:command%3Amcp%3A87120704-cc9f-4aa2-a52b-6adce6c1a39d%3Adelegate-task%3App-orgfix-r1`
- Skills: `node:delegated-task:command%3Amcp%3A87120704-cc9f-4aa2-a52b-6adce6c1a39d%3Adelegate-task%3App-skills-r1`
- Invite email: `node:delegated-task:command%3Amcp%3A87120704-cc9f-4aa2-a52b-6adce6c1a39d%3Adelegate-task%3App-invite-r1`
- Prior Claude native profile task: `a48855d0d07daf22b`; engagement task: `ac84d9182c1b722e4`. Recover their terminal results from the original thread before editing their worktrees; both were still actively changing files during this turn.

## Continuation

Recover completed task results, integrate only finished local commits, finish opportunity composition and page ordering, then run current-script checks and synthetic emulator/browser journeys for every row. Preserve failures and unavailable checks. The durable conversation goal remains active until all requirements are proved.

## Integration continuation, October 7

Applied invitation commit `10ab210d2` as `9d84d70f7`. Its terminal result reports 121 focused tests, typecheck, anti-slop and web lint passed, plus stubbed 1280px/390px browser review. Real SMTP/inbox delivery and emulator acceptance remain unproved. The first cherry-pick failed with local `ENOSPC`; removed only this integration's generated dependencies/build output and reused the completed invitation worktree's installed dependency directory. One cherry-pick reported `Can't find lefthook in PATH` during the cleanup transition; combined explicit gates remain mandatory.

Applied completed profile commits: `3438c2b24` (join), `860fe1024` (vouch route), `dc132b804` (owner publish listener), `c3119f705` (directory/OG token). Integration tests exposed a missing named `VouchForm` export and a still-required optional outcome. Corrected both locally and replaced relocated unchecked response assertions with schemas rather than changing the ratchet. Optional-outcome submit now passes. Retain both initial failures as evidence that individual commit intent did not prove the complete flow.

Current focused evidence:

- 39 tests passed across profile/brief UI, matching/API, invitation team and team route after invitation integration.
- 8 tests passed across published-brief and join regressions; the accompanying vouch test initially failed, then passed after the two local repairs.
- 87 tests passed across directory, OG token, domain service and corrected optional-vouch submission.
- Public brief tests prove last-published fields stay visible during a private draft, private edits stay hidden, and inactive/disputed/unclaimed organizations plus closed/expired offerings are excluded.
- Intermediate web typecheck passed; initial anti-slop gate failed on three relocated unchecked response casts. Replaced casts with parsing; ratchet now passes with 1,611 inherited findings. Full combined gate has not run.
- Real local browser sign-in as the existing fictional dev fixture succeeded. `/app/profile` loaded persisted projects and the fictional organization's matching brief, with Room after projects/recommendations. No console error observed. Full combined desktop/mobile, skill/credit views and take-on path remain pending.

The dev server was isolated on port 3037 and used existing local `demo-buffalo` emulators; no seed clearing or production access. SMTP credentials are empty and host is loopback. Disk space remains tight; stop and remove only task-created build caches between verification stages. Finish own UI changes before applying overlapping skills/profile commits. Existing profile/engagement native agents and org/skills T3 tasks remain in progress.

## Skills and opportunity composition continuation

Applied finished skills commit `dd9bccc66` as `a5c3b5686`, resolving shared Profile composition while preserving the brief reader and Room placement. Profile now orders Identity, Proof (shown skills), Projects, For you (jobs and briefs in one list), Room. This ordering is implemented; current combined rendered acceptance remains pending.

- 52 tests passed across nine profile/brief/skill extraction, resolution, model, service, reader and job-matching files.
- Three combined For you tests passed: exact job/brief links in one list, job failure preserves briefs, brief failure preserves jobs, retries and no false empty result.
- Skill-to-brief matching and refresh added: only current confirmed skills are read from the caller, vocabulary matches retain the organization wording and original work line, and skills read failures preserve ordinary brief recommendations. A 24-test five-file run passed; an additional three-test brief UI run passed after adding quote rendering coverage. These runs overlap; do not sum them.
- Web typecheck passed after composition. Anti-slop initially rejected a conditional empty-object spread; replaced it without changing the baseline, then the ratchet passed with 1,609 inherited findings.
- Skills cherry-pick hook initially failed two import-order warnings; corrected imports and full web ESLint/format/commit-message hooks passed.

Existing organization/profile agents remain live. Engagement now has finished local commits `4672a5769` and `190808cfa`, not yet integrated. Next: finish own matching commit, integrate engagement preserving skills/brief composition, recover org/profile final results and integrate them, then run full current gates and synthetic persistence/rendered journeys. No production or real mail delivery claim.

## Engagement integration in progress

Checkpoint `4672a5769` applied as `69387e265`. Cherry-pick `190808cfa` is in progress; four shared conflicts are resolved in the files, not yet staged/continued. Credits compose under Proof beside skills; co-owner reads remain separately authorized. Corrected a missing test import and public-display copy that claimed more than the owner-side data proves.

- Initial combined run: 42 tests passed, one co-owner helper test failed on its missing import. Corrected import; 34 tests passed across Profile, public credit tile and engagement service.
- Intermediate typecheck passed after conflict resolution.
- Restored unchanged anti-slop baseline: gate rejects nine new module-mock suppressions from engagement tests. Active delegated agent `/root/engagement_test_seams` owns narrow test seams/real request coverage; no gates will be weakened.
- Real persisted profile rendered at 1280px and 390px: credit, shown-skills empty state, projects, unified For you, then Room; no horizontal overflow. This is in-progress artifact evidence, not final acceptance.
- Following the exact recommended brief returned a rendered404 at `/app/connect/organization%3Abuffalo-test?offering=local-project-brief`. Public organization API returns200 for the same canonical synthetic record. Connect passes encoded route params while the API explicitly decodes them; regression assigned to the delegated read seam with malformed-encoding coverage.

Dev server3037 is running, session81052; no seed clearing/writes or production. Continue active test-seam repair before staging/continuing credit cherry-pick. Then integrate pending profile/org final results and run combined release/persistence/browser checks.

Encoded-ID fix follow-up: the delegated `readConnectProject` reader now decodes once and rejects malformed encoding. Revisited the same recommended URL at390px: it renders the exact published fictional brief, project selector, new-project title, optional note, public-credit opt-in and submit action, with no horizontal overflow. No proposal was submitted in this read-only follow-up. Regression tests and unchanged-gate proof remain the active delegated task.

Test-seam completion: 55 tests passed across eight engagement/public route files, unchanged anti-slop gate passed (1,590 inherited findings), focused ESLint and diff check passed. Public route implementations moved to `view.tsx` and JSON to `json/handler.ts`, retaining wrappers/metadata/cache exports. Initial JSON fixtures lacked `builderId`; corrected fixtures now exercise real visibility projection. Existing workspace React act warnings remain. No production, email or emulator writes.

## Full integration and gate findings

Credits finalized as `89e582ffd`; stewardship `a0037fb77` applied as `9b57b54a8`, vouch controls `0558246bb` as `bd6c6a49a`, editor `565965684` as `96d2f9744`. All planned implementation branches are integrated; acceptance remains unproved until combined checks finish.

- Combined organization/team/invite focused run:136 tests passed across17 files.
- Full editor/vouch/Profile/ProjectWorkspace run:44 tests passed across5 files. Existing React act warnings persist in workspace tests.
- `pnpm check:deep` failed at architecture boundaries: two public wrappers lacked explicit canonical resolver injection; engagement slug resolution directly invoked the project collection. Fixed wrappers by injecting the canonical resolver; moved slug query construction to owning Projects repository. Unchanged architecture scan then passed. No gate or allowlist changed.
- Independent audit found Team read still required verification. Removed that read gate while retaining active membership checks and all verified mutations. Unverified members can read names/roles; returned canManage=false hides invitation/member-email management.66 tests passed across service/team/access routes after this fix.
- Independent audit found pending weekly signup could grant community skills, and claim approval after an owner invite could create competing grants. Active delegated audit owns narrow fixes and lifecycle tests. Full gate rerun must wait for those edits.
- Real390px editor: opened About, Looking for, How you work, Appearance/discovery; bio/links/school/year, open-to/availability/roles, AI tools/metric, theme/directory/discovery controls rendered with no dialog horizontal overflow. This was read-only; actual save persistence belongs to ongoing syntheticHTTP acceptance.

Root dev3037 remains running for new delegated `/root/integrated_http_journeys`, which may create/clean only its unique fictional records; existing fixture records remain untouched. `/root/flow_acceptance_audit` owns room membership/claim fixes plus read-only audit. Next: gather results, commit targeted repairs, rerun full current gates, finish rendered checks and requirement-by-requirement acceptance.

## Integrated acceptance repairs

- Existing UI primitives now cover every new control;38 tests/sixUI files, typecheck, stylelint and unchanged design-system gate pass. New NativeSelect lives in existing UI Select module and preserves native labels/form/keyboard semantics; sharing keeps exclusive radio choices.
- Audit repairs (unstaged at this observation): confirmed weekly room access only; claim approval reuses active member grant and preserves owner/upgrades viewer; explicit empty canonical school wins over legacy school.54 tests/fourfiles, typecheck, focusedESLint and unchanged anti-slop pass. Historical duplicate grant ordering is being repaired through order-independent authorization, without data migration.
- Public organization JSON now explicitly contains organizationCredits, reread through the same public consent/source reader;9 route tests pass, private organizations avoid credit reads, failure returns503, no-store prevents cached withdrawn credits. This increases read latency instead of hiding consent changes behind the old cache.
- Co-owner project URLs now resolve actual storage owner through canonical Projects reference resolver, shared by ordinary project lookup and transaction-backed organization proposals. Existing page-presence opt-in and current co-ownership remain required.16 engagement service tests pass, including positive co-owner credits/proposal and retraction after page-consent removal/ownership removal. Initial newtest failed because the shared in-memory fixture silently treated array-contains as equality; fixture now implements actual operator semantics and rejects unsupported operators. Unchanged architecture/anti-slop checks pass.
- Synthetic HTTP passes progressed65→99→111 assertions at successive in-progress artifacts. Last failed orgJSON credit assertion prompted the real composition fix; scripts now also cover linktoken rotation, co-owner URLs and claim-after-invite. Reproduce final runner from `/tmp/bp-pp-integrated-http-journeys.mjs` after stable commit. Exact result files are `/tmp/pp-integration-*-results.json`; task cleans only its unique records/users and leaves existing dev account untouched. Full stable-artifact run pending.

## Stable repair and structure acceptance

- Repair commit `a3f0fdd54` is the clean start/end revision of `/tmp/pp-integration-46f12e29-results.json`:170 successful HTTP assertions and13 cleanup checks; one co-owner JSON assertion failed because the old wire packet omitted credit ID. This mismatch alone does **not** prove the credit was absent. New wire ID plus admitted co-owner paths now have36 focused projection/JSON/service tests; additional17 service tests cover private storage owner and page/source/consent withdrawal. Extended final HTTP run remains pending.
- Full `pnpm check:deep` passed package coverage/smoke, runtime/adapter and web check, then failed new unused exports/types. Removed unused declarations instead of changing gates. Runtime scan then found task-only fixture in live source; moved it under existing `__tests__` exclusion without changing config. Full final rerun pending.
- Public profile/preview now places Proof before Projects, retaining identity, links, public skills/vouches/credits/GitHub and curation; private For you/Room remain omitted.38 tests/fourfiles pass;1280/390 public rendered order and no overflow observed. Initial added test used an exact quote ignoring displayed quotation marks; corrected matcher then passed.
- Organization “Briefs & offerings” navigation and Home Projects deep link are implemented;8 workspace tests pass. Initial deep-link fixture returned a team packet for engagement reads, causing a test crash; corrected fixture now returns the real contract. Removed its inherited assertion rather than adding a suppression; anti-slop passes1589 inherited findings.
- Home source adds independently recoverable decisions/vouch requests/briefs, room and Log links; primary navigation plus project collection route reuse existing reads. Project workspace source exposes explicit sections/deep links, preserves drafts and Goals authority, supports existing three sharing modes/token-copy fallback. Final owner handoffs and browser confirmation are pending below.
- Loopback SMTP check `/tmp/bp-pp-smtp-transport-acceptance.mjs` sent one synthetic message through actual shared Nodemailer transport with unchanged local configuration; recipient/subject/invite link survived serialization. Domain invitation intentionally returns not_configured with empty SMTP credentials; real provider authentication/inbox delivery remains outside authorization and unproved.
- Canonical product ledger revision22 records this partial acceptance and completed capability-overhang/both-vault reevaluation; no promotion/new offer or customer-result claim.

## Final local acceptance — October 7

**Prepared source:** `f9e87ce7a7a5f4cc5af50d90e18ad6e10abbed19`, branch `feat/profile-org-integration`. All independent branch work and the accepted structure are integrated. Existing root WIP is preserved separately. No push, merge, deployment, production write or real message was performed. This is a complete local implementation and verification receipt, not a delivered shipment or evidence of real maker outcomes.

### Exact verification scope

- Pinned Node24.18.0/pnpm10.33.4 `pnpm check:deep`: exit0, `/tmp/bp-pp-integration-check-deep-faf4.log`. Includes privacy29, package219 tests/33files with coverage and MCP smoke, web3484 passed/1skipped across506files with coverage, isolated emulator rules7/2files, architecture/runtime/adapters, typechecks across workspace, ESLint/stylelint, unchanged anti-slop/design/launch ratchets, knip/cycles/depcheck. Existing React act warnings and expected caught failure logs remain. The one skipped test is retained; no baseline or gate was weakened. Started at `faf4f03065e9c22255109a96a72cfd493a53af74`; a one-selector CSS correction was present during the run and subsequently committed as `f9e87ce7a`. API/test bytes are unchanged between these revisions. Scoped stylelint additionally passed `/tmp/bp-pp-final-style-confirm.log`.
- Real local Auth/Firestore/Storage + HTTP acceptance: **275 assertions, zero failed sections, cleanupComplete=true**. [Durable result](acceptance/http-results.json), [harness source](acceptance/http-harness.mjs.txt), [reproduction and limitations](acceptance/http-scope.md). Both start/end HEAD are `faf4f03065e9c22255109a96a72cfd493a53af74`; both explicitly record the concurrent CSS correction. This was not a clean-tree run. One skills429 respected Retry-After59seconds and succeeded. Unique fictional fixtures were removed and verified absent; existing records were retained.
- Optimized build: exit0 with existing `pnpm build`, at `f9e87ce7a`, `/tmp/bp-pp-integration-build-demo.log`;1608 static pages generated. Local command supplies `NEXT_PUBLIC_SITE_URL=http://localhost:3037` and an explicitly synthetic API-key string starting `AIza`, retaining demo-buffalo and emulator flags. Initial build attempts failed environment verification for missing local site URL and malformed fake key (`build-final.log`, `build-final-local.log`); configuration was supplied, verifier was not bypassed. This proves a demo build, not production configuration. Built standalone server starts on3037 (`/tmp/bp-pp-integration-production-demo.log`).
- Static Impeccable detector: single final pass on50 changed non-test TSX/CSS files, exit0 with `[]`, `/tmp/bp-pp-impeccable-final.json`; no repeat detector or open-ended polish. One later CSS selector correction retains recommendation heading styling.
- Actual shared Nodemailer loopback transport serialized one fictional invitation with expected recipient/subject/link. Invitation service tests cover after-commit delivery/failure; copied token/resend acceptance passes HTTP. Empty SMTP credentials deliberately report not_configured and show copy fallback. Real provider authentication/inbox delivery is unproved and outside authorization.

### Rendered acceptance

Actual collaborative browser,1280px and390px: private profile Identity→Proof→Projects→For you→Room; public profile/preview Identity→Proof→Projects; editor fields; exact encoded brief connect page; Home decisions/room/log; Projects search; explicit project section/deep links with draft preservation; native sharing options; organization Projects deep link and proposal controls. No document/dialog horizontal overflow was observed in these cases. Existing fictional account/records were inspected; saved profile fields and authority transitions use the unique HTTP fixtures.

The optimized standalone build was then signed into through the real form and rendered the persisted profile and Home at390px and profile at1280px, with expected headings, credits/briefs and no overflow. Saved built-profile screenshots:

- Desktop: `/Users/jacobrhinehart/.croki/userdata/browser-artifacts/browser-screenshot-localhost-muyih05x-b7dfccdc.png`
- Mobile: `/Users/jacobrhinehart/.croki/userdata/browser-artifacts/browser-screenshot-localhost-muyih7b3-a173c5f8.png`
- Earlier final mobile project sharing dialog: `browser-screenshot-localhost-muyi08z7-d39eeffb.png`; organization Projects mobile/desktop: `browser-screenshot-localhost-muyi1p86-77acc83d.png`, `browser-screenshot-localhost-muyi1pad-c8cb0be6.png`; Home mobile/desktop: `browser-screenshot-localhost-muyhlv1w-9bf29223.png`, `browser-screenshot-localhost-muyhlv5q-278b54ce.png` (same browser-artifacts directory).

The preview host intermittently timed out focused clicks; reopening the attached preview and using the observed DOM target succeeded. This is preserved as an automation limitation, not silently counted as app failure or success. A full screen-reader audit, device QR scan and third-party OAuth are not established by these rendered cases.

### Original flow inventory

Paths below are relative to `apps/web`. All named tests are included in the passing full web gate; HTTP adds real authority/persistence evidence where indicated.

| ID  | Flow                                           | Current authoritative evidence                                                                                        |
| --- | ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| P1  | Create private profile / existing-profile join | Join screen/route neighboring `__tests__`; real profile create/read HTTP                                              |
| P2  | Profile home                                   | `Profile.test.tsx`, `BuffaloHasThis.test.tsx`, `ProjectBriefs.test.tsx`; rendered order                               |
| P3  | Full editor/avatar                             | `Introduction.test.tsx`, `profileDetails.test.ts`; all fields save/read HTTP; scoped SDK upload/read/denial/removal   |
| P4  | Visibility and replace link                    | Builder privacy route tests; old token denial/new token access HTTP                                                   |
| P5  | Owner preview                                  | Profile-preview route tests; rendered private/public order and no private recommendations                             |
| P6  | Public profile/share/QR                        | Public builder page, `RecordBento`, `ProofActionBar` tests; public HTTP/rendered projections; device QR scan unproved |
| P7  | Owner tools / private publish                  | `OwnerPrivateGate.test.tsx`, RecordBento listener/owner prompt tests; local owner tools inspected                     |
| P8  | Public project                                 | Project page/composition tests; actual coowner URL and current-source withdrawal HTTP                                 |
| P9  | Agent JSON                                     | Public JSON/composition tests; opaque credit ID, public/link/private HTTP                                             |
| P10 | Witness vouch                                  | Form/API/vouch service tests; actual submission with optional outcome omitted HTTP                                    |
| P11 | Request/list/revoke / received vouches         | `Vouches.test.tsx`, vouch-token/received route tests; source privacy/revoke HTTP; project/skill controls              |
| P12 | Moderation                                     | Admin vouch routes tests; actual unique vouch hide/show HTTP                                                          |
| P13 | Delete account                                 | Account route/boundary/deletion lifecycle tests; ownership409 barriers, resumed operation, Auth/Storage cleanup HTTP  |
| O1  | Directory                                      | `OrganizationIndex.test.tsx`, public page and `publicIndex.test.ts`                                                   |
| O2  | Public organization                            | Public page, capabilities/benchmarks tests; public credits HTML/JSON HTTP                                             |
| O3  | Follow/count/deadline                          | `workspace.test.ts`; actual go303/click, expired/closed410 HTTP                                                       |
| O4  | Corrections                                    | Actual admitted correction page/management/mailto link HTTP; no message sent                                          |
| O5  | JSON/embed                                     | Public JSON/embeds/organizationManagement tests; exact-origin200/CSP/no-store, wrong-origin403, revoked410 HTTP       |
| O6  | Claim                                          | Claim screen/route/service/admin tests; pending second claim and viewer→steward/current-owner preservation            |
| O7  | Add organization                               | Request handler/journey tests; actual request→approval→owner grant→activate→publish HTTP                              |

| Management and accepted additions                 | Evidence                                                                                                                                                                                |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Overview / activity / Information preview-publish | OrganizationWorkspace/screen/manage/publish tests; real published snapshot survives private draft HTTP                                                                                  |
| Briefs & offerings lifecycle                      | OrganizationOfferings/workspace tests; publish/close/deadline/follow and matched brief HTTP                                                                                             |
| Calendar preview/submission/admin approval        | OrganizationEventSources, management/admin event-sources handler/route tests; sourceStore proves only approved feeds refresh. Deployed daily refresh remains unproved.                  |
| Source connect/disconnect                         | OrganizationSourceConnections and sources route tests for revisions/replay/withdrawal and unverified-read/verified-write                                                                |
| Website embed settings                            | organizationManagement/embeds tests plus real exact-origin/revocation HTTP                                                                                                              |
| Team/roles/remove/invite acceptance               | Team/workspace/access tests; unverified read, verified writes, resend/replay/revocation HTTP                                                                                            |
| Activation/withdrawal/export                      | Activate route tests; management route tests explicitly enforce owner-only revision-bound withdrawal and anonymous/invalid/stale export/preview refusal                                 |
| Private discovery partners                        | Separate admin discovery-orgs route/service tests; public organization membership grants no partner authority                                                                           |
| Project relationship lifecycle                    | Engagement service/route/UI tests and propose→confirm→update→deliver→changes→redeliver→accept→withdraw HTTP                                                                             |
| Built for credits                                 | Both opt-ins, original work/source policy and current coownership tests; profile/project/org HTML/JSON projection and withdrawal HTTP                                                   |
| Shown skills / matching / sharing                 | Confirm/reject/undo/audience/UI/service tests; all3audiences, current room/member/source revalidation and command denial HTTP; jobs/brief failure independence tests                    |
| Home and personal navigation                      | HomePending/HomeScreen material tests47/4files; room/log/decisions/briefs and Home/Projects/Profile/Settings rendered                                                                   |
| Project sections and sharing                      | ProjectWorkspace tests19; Log/Asks/conditional Goals/Organizations/Vouches, whitelisted deep links, drafts, retained encrypted behavior, three native sharing options and copy fallback |
| Public/private profile structure                  | RecordBento/Profile tests and desktop/mobile rendered reading order                                                                                                                     |

### Retained failures and limits

Prior full gates failed real architecture boundaries, unused exports and misplaced fixture imports; source repairs resolved them with unchanged gates. The HTTP harness initially assumed a removed coowner page must return status404; Next streams notFound with200. Final denial requires canonical notFound metadata and absence of exact project/work/credit/JSON-LD; plain200 is never accepted as denial. Offering follow initially used slug instead of the UI's actual ID URL; corrected harness follows the actual UI contract. Earlier unpaced repeated runs hit429; final runner records and honors Retry-After without clearing limits or spoofing identity. Diagnostic receipts remain `/tmp/pp-integration-67d32e7f-results.json`, `2620991f`, `71494175` (all cleanup complete).

The old Storage emulator crashed when its temporary blob directory disappeared; Auth/Storage were restored under a task-specific TMPDIR, existing Firestore retained, and only the existing fictional dev Auth identity restored. Interrupted unique fixture cleanup proves pending=[] (`/tmp/pp-integration-b3d673e9-cleanup.json`). Account deletion also exposed missing Admin default bucket configuration; startup now uses existing configured bucket in emulator/production branches,7regressions plus actual SDK startup and real deletion pass. No secret or production bucket was accessed.

Source-level local scope is complete. Unproved: real SMTP/inbox delivery, deployed calendar/jobs scheduler, production configuration/delivery, ordinary maker/organization adoption, recipient usefulness and economics. These require separate release/access and observed-use evidence; this receipt grants none. Next authorized step is review this prepared branch/artifact. Release requires Jacob's explicit authorization.
