# Buffalo Projects — Codebase Audit Summary (Nov 2025)

This report summarizes a fast, comprehensive static audit of the repo — structure, build/test setup, config, security posture, DX, and likely friction points. Wherever possible, I reference exact files and lines for quick follow‑ups.

## Executive Summary

- Overall structure is cohesive and modern (Next.js App Router + Zustand + shadcn + Tailwind + Vitest + Playwright). Motion system, env utilities, and analytics abstraction are well‑designed.
- The project has clearly migrated from Vite/React Router to Next.js, but a few remnants remain (globs, tests, docs, deploy script). Addressing these will reduce confusion.
- Sensitive env files appear committed; at least one contains a live Firebase API key pattern. Remove from git history and rotate keys if necessary.
- Tailwind `content` misses `./app/**/*` causing potential class purging in production builds.
- Playwright config only runs `*.next.spec.ts`, but many tests don’t match and target a Vite server on port 5177. Unify to Next+3000 or split configs.
- CSP includes `unsafe-inline` and `unsafe-eval`. Consider tightening for production.

## Key Findings & Recommendations

1. Tailwind purge paths omit Next App Router

- File: tailwind.config.ts:6
- Issue: `content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}']` does not include `./app/**/*`.
- Risk: Missing styles in production (purged classes from app/)
- Fix: Include Next directories.

2. Mixed runtime/tooling: Next is primary; Vite remnants remain

- Package scripts are Next‑first (package.json:10–39), but repo still includes `vite`, `@vitejs/plugin-react`, `vite-env.d.ts`. Vitest uses Vite under the hood (OK), yet AGENTS/docs reference Vite for dev/build.
- Action: Update docs and clean unused deps if no longer needed for tests; otherwise clarify that Vite is present only for Vitest.

3. Committed env with live key pattern

- File tracked: .env.local (listed in root, despite .gitignore rules)
- Indicator: Contains `AIza` token pattern (scan result). Firebase web keys are public but must not be committed if they identify real projects; rotate if exposed.
- Actions:
  - Remove from git and history (`git rm --cached .env.local`; `git filter-repo`/`git filter-branch`) and verify on GitHub.
  - Ensure `.env.local` stays untracked; keep real values only in Vercel/env store.

4. E2E test split/mismatch

- Config: playwright.config.ts:7–11, 38–46 (uses dev server `npm run dev`, baseURL 3000, matches `**/*.next.spec.ts`).
- Many tests target Vite port 5177 and don’t match the pattern, e.g. tests/focused-ux-audit.spec.ts:6, 24, 53, 80 etc.
- Actions:
  - Rename intended Next specs to `*.next.spec.ts` so they run, or widen `testMatch` to include additional suites.
  - Replace `http://localhost:5177` with `${baseURL}` or `http://localhost:3000` to align with Next.

5. Deploy script references VITE\_\* vars

- File: deploy.sh:60–72
- Issue: Mentions `VITE_*` envs after build success message. Project now standardizes on `NEXT_PUBLIC_*`.
- Action: Update copy to avoid confusion and reflect Next naming.

6. Content Security Policy looseness

- File: next.config.mjs:9–22
- Includes `unsafe-inline` and `unsafe-eval` in script‑src. Acceptable during dev; for production consider removing `unsafe-eval` (and inline where possible) to harden.

7. Mixed navigation stacks

- Next‑native nav is used in `app/layout.tsx:19` via `PlatformNavNext.tsx`. Legacy React Router components remain under `src/components/navigation/*.tsx`.
- Action: Keep, but document migration boundaries or remove unused router components once not referenced by Next paths.

8. Secret scanning (static)

- Potential occurrences found in: package-lock.json, functions/package-lock.json, scripts/verify-env.mjs (pattern checks), src/services/firebase.ts (env read only).
- Action: Acceptable for pattern checks; confirm no raw secrets in code. Continue using `scripts/secret-scan.mjs` in CI.

9. Accessibility and motion

- Motion system respects reduced motion (src/config/motion.ts:260–320). Good.
- `PlatformNavNext` includes skip link and ARIA labels (src/components/navigation/PlatformNavNext.tsx:112–125, 181–195). Good.
- Continue to run axe via Playwright (`axe-playwright` present) once Node is available.

10. Dangerous HTML usage is sanitized

- `CommentItem` and `CommentInput` render sanitized HTML via markdown pipeline
  - src/components/comments/CommentItem.tsx:67–74 -> src/utils/markdown.ts -> src/utils/sanitize.ts
- Public project structured data uses stringified JSON (safe).

## Quick Wins (Proposed Patches)

You can apply these minimal changes safely:

1. Tailwind content globs (prevent class purging)

- Edit tailwind.config.ts: add `./app/**/*.{js,ts,jsx,tsx}` under `content`.

2. Playwright testMatch and base URL docs

- Decide whether to rename non‑Next tests to `*.next.spec.ts` or expand `testMatch`.
- Replace hardcoded ports in tests with Playwright `baseURL` usage.

3. Deploy script wording

- Replace `VITE_*` with `NEXT_PUBLIC_*` to match current env strategy.

4. Remove committed env

- `git rm --cached .env.local` and rotate keys if any were real.

## Notable Strengths

- Env access abstraction that supports both Vite and Next (src/utils/env.ts). Solid migration helper with deprecation warnings for VITE\_.
- Robust Firebase client bootstrap with runtime checks and emulator support (src/services/firebase.ts).
- Error logging abstraction with pluggable reporter (src/utils/logger.ts).
- Consistent motion tokens and accessibility opt‑outs (src/config/motion.ts).
- Comprehensive markdown and sanitization pipeline avoiding XSS.

## Next Steps I Can Run (when Node is available)

- Install deps and run: `npm run check:deep`, `npm run test`, `npm run build`, `npm run test:e2e` (Chromium project first).
- `npm audit` and `npm outdated` for security and update plan.
- Optionally add CI job to run `scripts/secret-scan.mjs` in PRs.

---

If you want, I can patch Tailwind content globs and the deploy script now, and prepare a test refactor plan to unify Playwright to Next’s baseURL.
