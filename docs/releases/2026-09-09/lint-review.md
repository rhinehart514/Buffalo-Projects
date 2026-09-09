# Release lint review — September 9, 2026

The inventory in `reviewed-lint-findings.json` records the exact additional findings reviewed for this release. The ratchets continue to reject new findings. These entries are accepted implementation debt, not claims that the code satisfies every preferred architectural pattern.

## Code findings

- Test module mocks and selector callbacks: retained for the existing Firebase, auth, browser, and Next.js test boundaries. Replacing these with new injection APIs would change architecture without improving the release assertions. The suite must pass independently of these lint exceptions.
- Conditional optional properties: retained where the API distinguishes an omitted field from a supplied value, including cohort groups, organization mutations, request bodies, and encrypted sync. Server schemas and authorization remain authoritative.
- JSON response helpers accepting `object` or `unknown`: these serialize already constructed response data or pass input to an existing parser. In particular, `decryptContent` immediately parses the encrypted envelope before cryptographic use.
- Runtime type checks: retained at FormData and fetch-error boundaries. They guard external representations rather than choose user permissions.
- Client response assertions in Introduction, settings, organizationRequest, ManagedResources, nextStepsRequest, and space registration: retained as debt on same-origin typed API consumers. They do not establish server authorization. Malformed success responses remain a hardening opportunity; this acceptance does not certify runtime validation of every client response.
- Local encryption verification assertions: scoped to the local verification script and its emulator responses.
- The bundled 469 Franklin model viewer is generated third-party code. Its exact output file is excluded from handwritten-source lint; the authored source remains checked.

## UI findings

- Native select, textarea, input, and button controls in the profile, organization workspace, campaign intake, saved-work, settings navigation, and private-project flows retain their authored labels and native interaction behavior. Their presence alone is not an accessibility defect. They remain candidates for later shared-component consolidation.
- Early-access illustration and campaign palette values are retained as the existing campaign art direction, rather than recoloring the release as part of a deployment fix.
- Sidebar's existing forwardRef wrappers are retained for their current consumers; migration to React ref props and data-slot instrumentation is deferred.
- The map input suppresses its inner outline because its containing `.globalComposer:has(input:focus)` supplies a two-pixel focus outline, including a forced-colors equivalent. This is a reviewed composite-control exception.
- Profile and next-step accent/paper literals and the rocket-loader blue were changed to shared semantic tokens instead of accepting additional literal colors.

Functional tests, production build, browser journeys, and production smoke checks remain separate release gates. No failure in those checks is waived by this review.

The vouch adapter tests now mock only the Firebase Admin boundary before capturing adapter methods. This prevents real credential initialization in CI; the 59 adapter assertions still exercise collection and transaction behavior. The single new module-mock finding is accepted for this test boundary.

Public signup release: four additional test module mocks isolate the existing Firebase/organization service boundaries and exercise success and fail-closed outcomes without production credentials. The Firestore limiter accepts unknown persisted values only at its database boundary and checks each timestamp is a finite number before calculating the shared budget. These two boundary-validation findings are retained intentionally. The exact six fingerprints are recorded in the release inventory. A separate real Firestore emulator check verified five concurrent requests consume one three-request budget; the production service account also completed a limiter transaction.
