# Coding standard

`CODING.md` owns Buffalo Projects' repository-specific engineering standard. It inherits the shared default from [`~/jacob/CODING.md`](/Users/jacobrhinehart/jacob/CODING.md) and defines the coding bar that is specific to this monorepo. Repository code, configuration, tests, and commands establish what is currently enforced. [`AGENTS.md`](AGENTS.md) adds task-routing and check-depth requirements. [`tools/oxlint/anti-slop/README.md`](tools/oxlint/anti-slop/README.md) explains the stricter JavaScript and TypeScript rules that protect type evidence and ownership boundaries.

This document is intentionally narrower than a generic style guide. It is built from:

- the current repository toolchain and enforced checks;
- DeepWiki's overlap across AI-native engineering repos, especially `vercel/next.js`, `openai/openai-python`, and `huggingface/transformers`; and
- current TypeScript, Vitest, and Next.js documentation.

## 1. Preserve contracts and ownership

- Parse untrusted input once at its I/O boundary, turn it into a named domain value, and pass typed values inward.
- Keep domain contracts explicit. Prefer named interfaces, schemas, and discriminated unions over loose dictionaries and shape-only types.
- Keep `packages/core` free of I/O. Inject repositories, clients, and other external dependencies through owned interfaces.
- Edit the true source of a generated or synchronized artifact, not the derived output.
- Do not silently broaden authority, visibility, or data exposure while making an implementation change.

## 2. Keep type evidence intact

- Preserve the repository's strict TypeScript posture. `strict`, `noUncheckedIndexedAccess`, `noPropertyAccessFromIndexSignature`, `noImplicitOverride`, `noImplicitReturns`, and `useUnknownInCatchVariables` are part of the baseline, not optional hardening.
- Prefer inference, `satisfies`, and schema-derived types over widening a value and asserting back down later.
- Use `unknown` only at true trust boundaries. Narrow it before property access, element access, calls, or object spread.
- Use `any` only when a real external constraint leaves no narrower contract. Document the invariant at the seam.
- If a type assertion is unavoidable, put the checked invariant directly next to it. "TypeScript cannot infer this" is not enough.

## 3. Test through owned seams

- Every fix or feature needs targeted verification. Add or update the narrowest test that proves the changed behavior.
- Prefer service and domain tests against injected fakes or in-memory implementations over module-level mocking of internal code.
- For HTTP boundaries, prefer request-level mocking or dedicated test servers over stubbing unrelated internal behavior.
- For UI work, verify consequential states: loading, empty, success, error, permission, and mobile or narrow-width behavior when the change can affect them.
- For release-sensitive behavior, verify production-like execution, not only dev-mode behavior. In this repo that usually means `pnpm build` plus the relevant Chromium journey or Playwright coverage.

## 4. Treat compatibility as part of the implementation

- Assume exported routes, schemas, shared package APIs, public machine descriptions, and persisted data shapes have downstream consumers.
- Do not remove, rename, reorder, or repurpose public fields, parameters, route shapes, or defaults casually. Make compatibility an explicit decision.
- When behavior changes, update the closest durable owner in the same change: code, tests, and the relevant context or public-description file.
- Migrations, fallbacks, and idempotence are part of finishing the work when a change crosses a trust or persistence boundary.

## 5. Let automation raise the floor

- Run formatting, linting, type checking, and tests early enough to improve the design instead of discovering issues at handoff.
- For non-trivial JavaScript or TypeScript work, run `pnpm lint:anti-slop` while implementing.
- Use `pnpm check` for normal repository work and `pnpm check:deep` for repository-wide, trust-boundary, or release-sensitive changes unless a narrower owner defines a stronger local requirement.
- If a required check cannot run, report the exact blocker and what remains unverified.

### Anti-slop rules

The anti-slop rules are part of this coding standard, not optional lint preferences. JavaScript and TypeScript code MUST:

- parse boundary values instead of carrying `unknown`, `object`, unknown-returning calls, unsafe dictionary types, or reflective property and function access through application code (`no-unknown-parameters`, `no-unknown-returns`, `no-unknown-type-aliases`, `no-object-parameters`, `no-unsafe-dictionary-type`, `no-reflect-get`, `no-reflect-apply`, and `no-runtime-typeof`);
- preserve type evidence instead of widening known values, chaining assertions, or widening and asserting back to a narrower type (`no-known-value-widening`, `no-chained-type-assertions`, and `no-widen-then-assert`);
- test through owned dependency seams instead of replacing internal modules (`no-module-mocking`);
- construct optional object fields explicitly instead of using conditional empty-object spreads (`no-conditional-empty-object-spread`);
- name values by domain role rather than structural “shape” (`no-shape-in-symbol-names`); and
- accompany an unavoidable assertion with an adjacent `SAFETY:` comment that states the checked invariant (`require-safety-comment-for-type-assertion`).

The baseline is a fingerprinted allowlist of inherited debt, never a reusable budget. Routine work MUST NOT raise or regenerate it, exchange one inherited finding for another, add a duplicate occurrence, or add a broad suppression. A genuine boundary exception MUST be line-scoped, name only the necessary rule, and explain the boundary or invariant that makes it safe. The executable definitions and examples live in [`tools/oxlint/anti-slop/README.md`](tools/oxlint/anti-slop/README.md).

## 6. Write code that can survive AI abundance

- Code should be understandable by the next agent and the next human reviewer without reverse-engineering hidden assumptions.
- Prefer explicit construction, straightforward control flow, and local reasoning over compressed cleverness.
- Keep PR-sized changes coherent and explainable. A faster agent is not permission to increase mystery or merge unrelated edits.
- Do not submit code, docs, or tests you do not understand well enough to defend.

## Commands in this repository

- Normal verification: `pnpm check`
- Deep verification: `pnpm check:deep`
- Web build: `pnpm build`
- Web unit and component tests: `pnpm test`
- Web e2e tests: `pnpm test:e2e:chromium`
- Anti-slop ratchet: `pnpm lint:anti-slop`

## Sources

- DeepWiki synthesis across `vercel/next.js`, `openai/openai-python`, and `huggingface/transformers`: https://deepwiki.com/search/across-these-repositories-what_06ba2b9e-7014-413d-b4c9-c8ebb37e3677
- TypeScript docs and tests on `unknown` and narrowing: https://github.com/microsoft/typescript/blob/main/tsc/testdata/baselines/reference/conformance/unknownType1.errors.txt
- Vitest docs on request mocking and test isolation: https://github.com/vitest-dev/vitest/blob/main/docs/guide/mocking/requests.md
- Next.js docs on verifying production behavior and production-exposed testing APIs: https://github.com/vercel/next.js/blob/canary/docs/01-app/02-guides/incremental-static-regeneration.mdx
