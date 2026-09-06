# Pages around the Map: local verification

Verified September 6, 2026. This is local implementation evidence, not a deployment receipt.

The existing Map remains the discovery surface. The surrounding release now shares navigation, heading and field treatment, more readable directory rows, quieter reading layouts, focused authentication, and open sections in settings and management. Organization and Space previews respond to their container width. Management includes navigation back to public discovery.

The route inventory is [product-page-inventory.md](product-page-inventory.md); shared composition is recorded in [DESIGN.md](../../DESIGN.md).

## Verification

- `pnpm check` passed: lint, types, anti-slop, runtime package verification, launch surfaces, and design-system checks.
- `pnpm build` passed with Node 24.18.0, `.next-polish`, and local Firebase emulators; all 779 static pages generated.
- 73 focused unit/component tests passed across navigation-adjacent surfaces, the Map, primitives, organization discovery, management, authentication, and settings.
- The broader browser pass checked 23 routes at 1440px and 390px: 46 successful route/viewport checks with no document overflow.
- After the final management and preview fixes, 14 affected route/viewport checks passed with no overflow. The management pages had one shared navigation, no nested main landmarks, and no clipped headings.
- Four selected connected-discovery Chromium tests passed on the final build: directory navigation; public Organization and Space usability at both widths; private records unavailable publicly; and sign-in returning to the requested management page. Four Axe scans reported no WCAG 2A/AA violations.
- A separate mobile journey followed the management navigation to Spaces successfully.
- `git diff --check` passed.

Native cross-document view transitions caused an actual streamed loading-state hang during navigation. Disabling that browser-level transition resolved the reproduced journey; local component and App Router motion remain owned by their existing implementations.

The 21st static review returned no errors, two max-width warnings, and one overflow suggestion. Rendered desktop and narrow checks did not reproduce those layout risks. This does not certify every possible interaction or replace the owner's visual review.

## Review locally

The compiled server runs at <http://localhost:3010> with local emulators. Start with Explore, Spaces, Organizations, a Job or Event, sign-in, Your work, settings, and management. Local organization/space fixtures are explicitly fictional.

Detailed logs, route results, and screenshots are in `/tmp/buffalo-polish/`, including `check-final.log`, `build-complete.log`, `connected-final.log`, `journeys.json`, and `final-affected-journeys.json`. These temporary artifacts are not committed. Old local generated route types and ignored static sitemap copies were moved aside there so the preview uses current routes.

No changes were pushed or deployed as part of this polish pass.

## Personal profiles and sharing

The September 6 follow-up adds `/app/profile` using the existing Profile editor and identity APIs. It is reachable from public navigation’s personal menu, the Map menu, and private navigation. Existing organization-only accounts can explicitly create a personal profile, including entering a name when their login has none. No People directory is included; see ADR 0012.

Verification for this follow-up:

- 64 focused tests passed across settings/profile editing, the Map, public navigation, and middleware.
- The production build passed with Node 24.18.0 and all 780 static pages generated. An earlier attempt timed out on existing Job pages; the isolated rerun passed.
- A fresh, verified local account completed profile setup through the UI, started private, saved and reloaded its introduction, opened private preview, shared a tokenized link with an anonymous browser, and revoked that link by returning to private. The anonymous browser then reached the actual not-found page.
- The personal menu worked on mobile and restored focus after Escape. Desktop and mobile screenshots showed no document overflow.
- Profile Axe checks at 1440px and 390px found no WCAG 2A/AA violations.
- The scoped 21st review found no errors, warnings, or suggestions. The new menu uses the existing floating-shadow token.

Current follow-up artifacts are `/tmp/buffalo-profile-tests-final.log`, `/tmp/buffalo-profile-build-isolated.log`, `/tmp/buffalo-profile-check-complete.log`, `/tmp/buffalo-profile-sharing-final.log`, `/tmp/buffalo-profile-a11y.log`, and `/tmp/buffalo-profile-*.png`. They are temporary local evidence. The compiled review server is at <http://localhost:3010/app/profile>; no changes were pushed or deployed.
