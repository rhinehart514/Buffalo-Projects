# Next release: discover, participate, bring your work

Accepted by Jacob on September 6, 2026. Local implementation is authorized. Push, deployment and a full release are not authorized by this decision.

## Promise and scope

Discover something worth doing in Buffalo, understand how to get involved, and bring your own work forward. Five capabilities form the release: accountless Map discovery; substantive operator-controlled Spaces and organizations; private Project creation and continuation; optional personal profiles and deliberately shared work; and clear resource management, preview and publication.

Spaces receive the most expressive introduction, grounded in an actual available place and action. Source owners retain access, applications, registration and operational decisions. 469 retains its independent site and actual planning status. No People directory, invented activity, implied matching, or unsupported Space joining/booking is included.

The three complete journeys are explore → recognize a possibility → participate; start → develop → choose to share; and take control → shape the presentation → publish. Supporting auth, settings, invitations, reading, recovery, embeds and administration are part of coherence and verification, not separate promotional launches.

## Design standard

Start with what someone can do, its first useful action, resulting state and reason to return. Question whether a new page is necessary. Make state, action, permission, consequence and recovery clear; allow uses and combinations to unfold through interaction.

Compose around meaningful content. Keep object/action meanings, navigation behavior, identity rules, accessibility, permissions and saved work stable. Permit arrangement, emphasis, density, media and sequencing to vary for an explicit reason: content shape, capability, preference, device or prior action. Do not use random variation, a universal template or runtime-generated UI by default.

Field, focus, context, connections and action describe possible relationships; they are not mandatory sections or five new components. Use authored compositions and existing behavior primitives. Demonstrate flexibility through materially different realistic content and outcomes.

Introduction and continued use are designed together. Availability is separate from introduction history. A substantial introduction must be skippable and revisitable, preserve tasks and navigation, and have a defined end to temporary promotion before rollout. Small improvements need only contextual feedback. Do not ship a launch overlay before eligibility, dismissal, re-entry and fallback are implemented.

Use tangible examples and results, not fake scarcity, exaggerated copy or decorative machinery. Recognition, anticipation and ownership are design hypotheses. Real dates can create urgency; curiosity comes from useful connections. Account and permission decisions stay calm.

For substantial capabilities deliver connected product explanation, distinct design directions, working interaction/result, reusable rules, release/return behavior and shipped-quality verification. Evaluate usefulness, structure, comprehension, interaction/recovery, accessibility, composition, expression and polish in that order. Test sparse/dense content and consequential failure states. Views and announcement clicks do not prove usefulness or adoption.

## Working owners

- [Page directions](page-by-page-direction.md) define coverage and starting hypotheses, not fixed templates.
- [Research](product-redesign-research.md) records inspected Mobbin/21st references and Context7 guidance.
- [Audit queue](release-audit-order.md) owns route/state verification.

## Initial implementation slice

Started locally: public personal navigation groups work/profile separately from management/settings; Spaces removes repeated introductory regions and exposes named destinations sooner; Your work removes redundant empty activity and duplicate empty-state creation, and links to the private profile editor; management entry uses direct access language.

These are initial surface changes, not completion of the compositional redesign. Substantial Space presentation, Project/profile compositions, mobile discovery continuity and operator preview/publication remain subsequent implementation work. Verification results belong in the implementation receipt, not an implied release-ready claim.

## Initial verification

The first slice passed `pnpm check`, `pnpm lint:anti-slop`, 11 focused HomeScreen/Spaces/management tests, and a 21st review of four changed components with zero findings. Chromium checked Spaces and the grouped personal menu at 1440px and 390px, including link destination, overflow and Escape focus restoration; screenshots were inspected. This does not verify the complete private work or operator journey after these changes. Production build passed, including all 780 static pages. An initial cache write ran out of disk space; removing generated preview/webpack caches allowed the build to finish. No source or worktrees were removed.

## Brownfield decision and second implementation slice

Jacob explicitly set the existing product as evidence and leverage, not a constraint. Reuse has no automatic priority over a better outcome. Preserve ownership, private data, source authority and continuity through migration; recompute screens, components and architecture when the product benefits. The page inventory remains coverage, not a template system.

Second slice: Space purpose and access are composed together, with record background progressively disclosed. Private work gives the most recently active Project primary emphasis while retaining all other Projects and real updates. Project creation opens the saved private Project immediately rather than relying on a toast action. These changes retain the existing APIs and permission contracts because those contracts still serve this outcome, not because replacement was excluded. Validation passed: full `pnpm check`, production build (780 static pages), seven focused tests, and a Chromium journey against real local emulator APIs. The journey covered parse failure with input retained, successful retry, private creation, automatic navigation, reload persistence, work and Space compositions at 1440px/390px, expandable record context, and WCAG2A/AA Axe checks. Four screenshots were visually inspected. Context7 confirmed Base UI 1.6 focus behavior; the 21st review reported four autofocus warnings in the existing dialog/input pattern, with no other findings. Focus remains deliberate inside the dialog and Escape recovery has focused coverage.

One initial fresh-browser sign-in attempt looped through the middleware sign-in redirect; the next two attempts signed in normally without an auth-code change. This intermittent issue is unresolved and belongs in the entry/recovery audit before release. The production build and successful journey do not close it. The expanded product-wide redesign remains in progress; this slice establishes structural changes for creation, continuation and Space decisions, not full completion of all surfaces.
