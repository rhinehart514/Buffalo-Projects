# Taste Learnings — Buffalo Projects

## 2026-03-16 (eval A, stale server) — http://localhost:3000

**Overall**: 40/100 (first eval — baseline)
**Market**: builder accelerator (references: Y Combinator, Buildspace, On Deck)
**Weakest**: information_architecture at 20 — page was serving a dried fruit company instead of the accelerator
**Strongest**: emotional_tone at 40 — the dried fruit copy had genuine warmth
**Followed prescriptions**: first eval
**Ignored prescriptions**: first eval
**Surprise**: The dev server was serving stale cached content from a previous version. Code on disk had the accelerator but the browser showed dried fruit. Server restart required.
**Learning**: Always verify the dev server is serving current code. Stale Turbopack cache can persist old content across sessions.

## 2026-03-16 (eval B, fresh server) — http://localhost:3000

**Overall**: 44/100 (previous: 40/100, delta: +4)
**Market**: builder accelerator (references: Y Combinator, Buildspace, On Deck)
**Weakest**: scroll_experience at 35 — homepage is 75% dark void from scroll-reveal animations not rendering
**Strongest**: hierarchy at 55 + layout_coherence at 55 — consistent design system, clear identity
**Followed prescriptions**: Replaced dried fruit page with actual accelerator content (major prescription from eval A)
**Ignored prescriptions**: None (first actionable eval of the real product)
**Surprise**: The actual codebase is dramatically better than the stale version — a complete accelerator landing page exists with good copy and intentional design. But 3 of 6 routes timeout, and scroll-reveal animations hide most homepage content.
**Learning**: The product has more content than it shows. The #1 taste bottleneck is not missing design — it's broken rendering (scroll-reveal gates, route timeouts). Fixing mechanics will unlock a bigger score jump than adding visual polish.

## 2026-03-16 (eval C, all routes working) — http://localhost:3000

**Overall**: 55/100 (previous: 44/100, delta: +11)
**Market**: builder accelerator (references: Y Combinator, Buildspace, On Deck)
**Weakest**: contrast at 40 — body text at white/30-35 is physically hard to read on near-black across every page
**Strongest**: hierarchy at 60 + layout_coherence at 62 — clear identity on every page, consistent design system, proper heading structure
**Followed prescriptions**: Fixed all 3 broken routes (info-session, mentor, curriculum/*). Fixed scroll-reveal so homepage content is visible.
**Ignored prescriptions**: Text contrast still white/30-35 (prescribed white/60). No visual elements added (still 0 images). No post-deadline timeline guidance.
**Surprise**: The curriculum sub-pages (/curriculum/builder, /curriculum/operator) are the best pages on the site. The Starting fresh / Already building dual-path guidance is genuinely thoughtful and product-specific. These pages have better content density and scroll feel than the homepage. The mentor form is well-designed with specific examples and toggle buttons.
**Learning**: Fixing mechanics (broken routes, hidden content) yielded +11 points — confirming eval B's prediction that mechanics > polish. The next plateau is visual: contrast, imagery, and social proof. The product now has content depth but presentation issues. The curriculum pages prove the team can make good content — the homepage and /apply need to match that energy.

## 2026-03-17 (eval D, Vercel preview feat/v1-inside) — buffaloprojects-git-feat-9aa7b3-...vercel.app

**Overall**: 52/100 (previous: 55/100, delta: -3)
**Market**: builder accelerator (references: Y Combinator, Buildspace, On Deck)
**Weakest**: scroll_experience at 32 — homepage scroll-reveal STILL broken on Vercel preview. 3 viewport-heights of black void. The content is in the DOM but invisible.
**Strongest**: emotional_tone at 62 — copy keeps improving. "Started by builders. Run by builders." + first-person track descriptions are genuinely good.
**Followed prescriptions**: Added sign-in link to nav + hero (wayfinding +7). Fixed curriculum CTAs from dead /info-session to /apply.
**Ignored prescriptions**: Text contrast still white/30-35 (prescribed 3 evals ago). Scroll-reveal still broken (prescribed 2 evals ago). Zero images (prescribed 2 evals ago).
**Surprise**: Score DROPPED 3 points despite IA improvements. Why? The new authenticated layout exposed two new problems: (1) sign-in page is WHITE on a dark product — a jarring visual break that hurts polish and layout_coherence, (2) dashboard unauth state shows "Sign out" when nobody is signed in. Also /apply still links to /info-session despite curriculum pages being fixed. New features creating new surface area for polish failures.
**Learning**: Adding features without fixing existing debt creates regression. The IA improvements (shared nav, sign-in links) are real progress, but each new surface (sign-in page, dashboard states) needs to match the existing quality bar. The three prescriptions from eval C (contrast, scroll-reveal, imagery) remain the highest-leverage fixes — they've been ignored for 3 evals now. Contrast and scroll-reveal are MECHANICAL fixes that would yield +20 each. The product is stuck at 50-55 because it keeps adding scope instead of fixing the known problems.

## 2026-03-17 (eval E, localhost fresh server) — http://localhost:3000

**Overall**: 46/100 (previous: 52/100, delta: -6)
**Market**: builder accelerator (references: Y Combinator, Buildspace, On Deck)
**Weakest**: scroll_experience at 25 — homepage Reveal component still starts at opacity-0. Full-page screenshot: 70% of page is black void. Fifth eval flagging this.
**Strongest**: hierarchy at 62 — hero typography is bold, heading structure is proper, section labels work.
**Followed prescriptions**: None of the top 3 from eval D.
**Ignored prescriptions**: (1) Text contrast — still white/25-35, now scored lower (28) because code reading confirmed WCAG failure by 2-3x. (2) Scroll-reveal — still broken, 5th eval prescribing this. (3) Zero images — still no visual elements.
**Surprise**: Score dropped further (-6) because code-level analysis revealed the contrast problem is worse than screenshots suggested. text-white/15 and text-white/20 are used extensively in step numbers, footer, and nav — these are below 2:1 contrast ratio. Also discovered duplicate nav: layout.tsx provides a nav AND HomeScreen.tsx renders its own nav in the hero section. And the APPS_CLOSED variable (HomeScreen.tsx:87) has flipped the primary CTA from "Join" to "Curriculum" — the homepage no longer has a direct apply CTA.
**Learning**: The product is regressing because the same two mechanical problems (scroll-reveal, contrast) have been prescribed for 5 consecutive evals and never fixed. Each eval adds new surface area for problems while the foundation remains broken. The score will not break 55 until these two issues are fixed — they are the ceiling. Prediction: fixing just these two would yield 58-65 overall.

## 2026-03-18 (eval F, code-based) — /dashboard (first inner surface eval)

**Overall**: 52/100 (previous: 46/100, delta: +6, but different surface — not comparable)
**Market**: builder accelerator (references: Y Combinator, Buildspace, On Deck)
**Weakest**: contrast at 35 — text-white/20 on ALL section labels fails WCAG AA. The contrast problem from public pages followed the founder inside. 6th eval prescribing contrast fix.
**Strongest**: layout_coherence at 62 — the two-column mission control layout is architecturally sound. Consistent spacing scale, shared card tokens, clear left/right information split.
**Followed prescriptions**: N/A (first dashboard eval). The unified nav (AdaptiveNav) was followed from eval D.
**Ignored prescriptions**: Contrast — again. text-white/20 in the new dashboard components repeats the exact same WCAG failure pattern from public pages.
**Surprise**: The dashboard architecture is genuinely good — two-column viewport-locked layout with independent scroll per panel, StatusBar for orientation, clear workbench/context split. This is the first inner surface that feels intentionally designed rather than scaffolded. But it inherited the product's worst habit: ghostly text contrast.
**Learning**: Good architecture can coexist with bad contrast. The layout decisions (mission control, StatusBar, left=agency right=awareness) are sound and not template-derivable. But the text-white/20 pattern is now a product-wide disease — it's in public pages AND inner surfaces. A single global token change (section label opacity) would fix it everywhere. This should be a CSS variable, not 50 individual class instances.

## 2026-03-18 (eval G, Playwright full flow) — http://localhost:3000 (7 routes)

**Overall**: 45/100 (previous: 52/100 dashboard, 46/100 public — delta: -1 vs public)
**Market**: builder accelerator (references: Y Combinator, Buildspace, On Deck)
**Weakest**: scroll_experience at 20 — homepage Reveal component STILL hiding 70% of content. 7th eval prescribing this. Also /program nav link is a 404 (IA dropped to 38).
**Strongest**: hierarchy at 60 — hero typography commands attention on every page. Curriculum is the star surface.
**Followed prescriptions**: (1) Sign-in now has "Apply for the next cohort" link (wayfinding escape hatch from eval F). (2) Auth guard preserves return URL.
**Ignored prescriptions**: (1) Scroll-reveal — 7th eval. (2) Contrast — 7th eval. (3) Sign-in dark theme — 3rd eval.
**Surprise**: /program is in the nav on EVERY public page (AdaptiveNav.tsx:128-133) and it's a 404. This is the feature defined as `program-hub` in rhino.yml with `status: planned` — it was added to the nav before the page was built. This dropped IA from 55 to 38 and wayfinding from 58 to 42. A phantom nav link is worse than no link — it trains visitors that the nav is unreliable. Also: the 404 page and sign-in page are both WHITE on an otherwise fully dark product — two jarring visual breaks.
**Learning**: Three chronic problems are now confirmed as the product's ceiling: (1) scroll-reveal hides content, (2) contrast fails WCAG, (3) auth pages break visual coherence. These have been prescribed for 7, 7, and 3 evals respectively. The score will not break 55 until at least two of these three are fixed. New finding: adding planned features to nav before they exist creates active damage — /program in nav → 404 → IA regression. The curriculum pages remain the quality bar the rest of the product should match. Builder Track is genuinely the best page on the site — domain-specific content, good density, proper scroll experience.

## 2026-03-18 (eval H, post-fix verification) — http://localhost:3000 (6 routes + 5 behavioral flows)

**Overall**: 59/100 (previous: 45/100, delta: +14)
**Market**: builder accelerator (references: Y Combinator, Buildspace, On Deck)
**Weakest**: distinctiveness at 38 — the product looks like every dark-theme SaaS app. Content is unique; visuals are not.
**Strongest**: layout_coherence at 70 — one design language across ALL surfaces for the first time. Dark theme, consistent tokens, matching nav everywhere.
**Followed prescriptions**: ALL THREE chronic prescriptions fixed in one session:
  (1) Scroll-reveal: Reveal component now starts at opacity-90 not opacity-0 — content visible (+35pts)
  (2) Contrast: all text-white/15-35 bumped to /40-55 across 19 files (+22pts)
  (3) Sign-in dark theme: converted from white to dark, added nav (+10 polish, +16 wayfinding)
  Also: /program 404 removed from nav (+17 IA), 404 page dark with nav, join page dark with nav.
**Ignored prescriptions**: None — all prior prescriptions addressed.
**Surprise**: +14 overall from purely mechanical fixes. No new features, no new design, no new content. The product jumped from "broken rendering" to "coherent product" by fixing bugs. The prediction from eval G ("score will not break 55 until at least two of three are fixed") was exactly right — fixing all three yielded 59. The behavioral tier scored 94/100 (0 blockers, 0 majors, 2 minors). The main user flows all work.
**Learning**: The new ceiling is distinctiveness (38) and emotional_tone (55). These cannot be fixed with find-and-replace — they require actual design decisions: a unique visual element, imagery, illustrations, a 5-week journey visualization. The contrast fix was the biggest single-dimension jump (+22), validating that WCAG compliance isn't just accessibility — it's the difference between "ghostly" and "readable." Layout coherence (+15) confirms that visual consistency comes from removing outliers (white auth pages) not adding polish. The behavioral tier (94/100) proves the product works — the issue is now purely visual identity.
