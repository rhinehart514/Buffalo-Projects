# Early-access page

Route: /early-access. Local prototype; not deployed.

The form stores consented contact requests in the server-owned earlyAccessRequests collection. No automated messages are sent. Repeated email submissions do not overwrite existing details. Production requires the existing Firebase Admin and distributed rate-limit configuration.

The user's provider priorities are preserved in the sources.ts tier values: tier 1 is LinkUp, HigherGov, Data Axle, Regrid, Candid, JobsEQ, Coresignal, Instrumentl; tier 2 is Revelio Labs, Placer.ai, Crunchbase, PitchBook, People Data Labs, GovWin, Lightcast. No outreach has been sent. Only Lightcast is described as incoming; other providers remain under consideration. Public-source links are listed separately.

Source icon provenance is recorded in source-assets.json. The current page reuses existing Buffalo rocket and notebook sketches with actual provider site icons. Generated name sketches and people scenes were rejected and are not displayed.

Validation: API tests cover consent, validation, cross-origin rejection, rate limits, duplicate preservation, honeypot, and storage errors. T3 browser checked layouts from 320 to 1600px without horizontal overflow; simulated failed and successful requests preserved form input and moved focus correctly. These simulated requests made no real submissions. Live production persistence was not exercised.

The generated composition has now been applied as an editorial split layout, with real provider marks and existing object sketches. Logos pop in with staggered overshoot; the rocket lifts and settles. Playback starts on visibility and can be replayed. Reduced-motion rules disable the scene animations. Source links use logos and plain names, without underlines, diagonal arrows, or divider rows.

Reference composition:
/Users/jacobrhinehart/.codex/generated_images/01a082fe-e253-7e02-bacd-bc2ee90b0ffc/exec-165ce235-93e8-438f-8dd2-a2f419ebca84.png
