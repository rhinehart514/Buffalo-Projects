# Integrated local HTTP acceptance

Harness: `/tmp/bp-pp-integrated-http-journeys.mjs`.
Checkout: `/Users/jacobrhinehart/Desktop/bp-pp-integration`.
Run with the pinned Node runtime from that checkout:

```sh
export PATH=/opt/homebrew/opt/node@24/bin:$PATH
PP_REVISION=$(git rev-parse HEAD) node /tmp/bp-pp-integrated-http-journeys.mjs
```

Requires the already configured local demo-buffalo runtime: Next3037, Auth9099, Firestore8180, Storage9199. It checks the local configuration and emulator health before writing. Uses installed Firebase SDKs; no added dependencies. The existing fictional admin only signs in and approves/moderates unique harness records. SMTP credentials stay empty; no email is sent. External offering URLs are inspected via manual redirect without following them.

Each run generates a unique pp-integration prefix, writes a durable JSON receipt immediately, records start/end HEAD and changed paths, and cleans and verifies only its own exact Firebase/Auth/Storage records. Responses do not persist bearer tokens. The former-coowner denial HTML is fictional local acceptance evidence.

Coverage: profile fields/invalid input/publication; actual scoped avatar upload/read/profile clear/object delete; project create/read; manual work log input/read; confirmed shown skill, all three audiences, source privacy and membership removal; link token rotation/private preview; organization add/review/owner grant/activate; unverified team/workspace reads with verified writes; invite/resend/old token denial/copied-token acceptance; private offering edit with stable public snapshot and matches; proposal/confirm/update/deliver/change request/accept/two-sided credit consent/withdrawal/source privacy; profile/project/organization public credits; coowner URLs/canonical owner resolution/removal denial; offering redirects/clicks/deadline/close; correction links; exact-origin organization embeds and revocation; viewer invitation followed by claim approval upgrade; deletion barriers, resumed begun deletion and Auth/Storage removal; vouch without optional outcome, admin visibility, source privacy and request revocation.

Limits: this is HTTP and Firebase SDK acceptance, not browser interaction or production delivery. Weekly-room membership is simulated with unique local interest status fixtures. Deadline passage is simulated by moving only the harness offering's stored/public snapshot deadlines into the past after a valid future publication. Deletion retry begins from a uniquely owned seeded pending operation; it does not force an actual runtime failure. The avatar UI clears the profile URL; separate owner SDK object removal proves Storage authority and cleanup, not automatic object deletion by that button. SMTP delivery remains unconfigured. Correction mailto rendering is verified without sending a message. Connected GitHub/LinkedIn/OAuth, deployed jobs and real partner integrations are outside this harness.

A Next streamed notFound may have HTTP200. Former-owner withdrawal requires canonical Project Not Found metadata, NEXT_HTTP_ERROR_FALLBACK;404, and absence of the exact project title, work line, credit and project JSON-LD. Plain 200 is never accepted as denial by itself.

The local generic skills limiter permits ten requests per minute. The harness preserves observed429 events and respects Retry-After for at most two retries up to60 seconds each. It does not alter app limits, reset limiter state or spoof identity headers. Earlier failed receipts remain separate artifacts.

Final result: 275 assertions passed, zero failing sections, cleanupComplete=true. Start/end HEAD `faf4f03065e9c22255109a96a72cfd493a53af74`; both recorded working tree change arrays contain `apps/web/app/(authenticated)/app/profile/Skills.module.css`, an external concurrent CSS change. This was not a clean-tree acceptance run. Receipt `/tmp/pp-integration-ba501d5f-results.json`. One recorded skill POST429 waited its Retry-After59 seconds, then passed.

Preserved current-head diagnostic receipts: `/tmp/pp-integration-67d32e7f-results.json` (status-only Next denial and noncanonical offering URL), `/tmp/pp-integration-2620991f-results.json` (status-only Next denial), `/tmp/pp-integration-71494175-results.json` (unpaced rate-limit failure plus dependent checks). All have cleanupComplete=true. Earlier Storage interruption and recovery: `/tmp/pp-integration-b3d673e9-interrupted.json` and `/tmp/pp-integration-b3d673e9-cleanup.json`; the latter records pending=[].
