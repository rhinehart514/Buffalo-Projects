# Page-by-page design audit

This audit covers the local Organization and Space integration. Production has
not been deployed by this work. The fictional records below exist only in the
`demo-buffalo` emulators.

## Start the local preview

Use Node 24.18.0 and pnpm 10. Start the emulators and seed with the commands in
[design-sandbox.md](design-sandbox.md). The seed creates missing records and
preserves edits. It includes inactive/draft records for permission and readiness
review, and separate published records for public-page review.

The integration preview uses port 3010. If it is no longer running, start it from
the repository root:

```sh
SMTP_USER= SMTP_PASS= NEXT_DIST_DIR=.next-integration pnpm --filter @buffalo/web dev:emulator --port 3010
```

Sign in at <http://localhost:3010/signin?redirect=%2Fmanage> with
`rhinehart514@gmail.com` and emulator-only password `BuffaloDesign1`.
This account is separate from production and has grants only for its fixtures.

## Public journey

Review each page at desktop and phone widths. Follow its main action before
judging the visual treatment. Check keyboard focus, long names, empty results,
and whether the next destination remains clear.

| Page                                                                                                  | What to review                                                                                                            |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| [Explore](http://localhost:3010/)                                                                     | Map and list work together; Events and Jobs remain accessible; Spaces and Organizations have clear entry points.          |
| [Spaces](http://localhost:3010/spaces)                                                                | Actual places appear before explanatory material; draft and published records cannot be confused.                         |
| [Published Space fixture](http://localhost:3010/spaces/integration-review-space)                      | Name, purpose, operator, access, and official website establish what a visitor can do.                                    |
| [469 Franklin](http://localhost:3010/spaces/469-franklin)                                             | The draft is honest about confirmation and operating authority. A future operator-published record owns this address.     |
| [Organizations](http://localhost:3010/organizations)                                                  | Discovery leads into an Organization's related activity.                                                                  |
| [Published Organization fixture](http://localhost:3010/organizations/integration-review-organization) | Authored information and official site are prominent; evidence details are available without dominating the page.         |
| [Events](http://localhost:3010/events)                                                                | Event discovery and detail retain the source's participation link. Follow an event to inspect the detail state.           |
| [Jobs](http://localhost:3010/jobs)                                                                    | Job discovery and detail retain the employer's application route. Follow a job to inspect the detail state.               |
| [Working room](http://localhost:3010/open-cohort)                                                     | The interest form is easy to understand; dates and venue remain unconfirmed; consent matches the requested communication. |
| [About](http://localhost:3010/about)                                                                  | Company explanation agrees with the product's actual behavior.                                                            |

The published fixtures are deliberately labeled fictional. The Space uses an
existing Place reference to exercise publication checks; it does not assert an
operating relationship with 469 Franklin. Public discovery may also include
already-published source records. Those are distinct from local fixtures.

## Owner journey

Start at [Manage](http://localhost:3010/manage). Review the inactive Organization
and draft Space first, then the published fixtures. Use the published fixtures
for reversible editing and public-page comparison.

| State                    | What to review                                                                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Signed out               | Management leads to sign-in and returns to the intended resource.                                                                           |
| Signed in                | Only resources with an applicable grant appear.                                                                                             |
| Organization editing     | Make one descriptive change, preview it, then publish. The preview and public page should show the same result.                             |
| Organization publication | Check readiness feedback and the consequences of activation or withdrawal.                                                                  |
| Sources                  | Ownership, source URL, current status, and any failure are understandable.                                                                  |
| Space editing            | Operating facts, access, and the official destination are clear; publication requires the operator's accepted role and real Place evidence. |
| Embed settings           | Publication and origin restrictions remain understandable; removal stops access.                                                            |
| Missing permission       | A guessed management URL cannot reveal or edit another resource.                                                                            |
| Narrow screen            | Forms, previews, disclosures, and consequential actions remain usable without horizontal scrolling.                                         |

Existing Projects and private Cohort workflows retain their own authority and
privacy boundaries. A local owner grant does not grant platform administration.

## Verification

The final aggregate web run passed 274 test files: 2,014 tests passed and one
was skipped. Type checking, lint, style checks, design-system checks, dependency
checks, and shared-package checks also passed during integration.

The user authorized pushing this state before the production build and browser
journeys. Those checks remain pending. The earlier development preview was
stopped; use the startup instructions above to reopen it. No production
deployment or operator adoption has been verified.
