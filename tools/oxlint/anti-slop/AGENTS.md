# Anti-slop rule authors

Read [`README.md`](README.md) before changing this plugin. Rule source, diagnostics, focused fixtures, and the repository ratchet must describe the same boundary.

- Add or change a rule only for a syntactic pattern with one defensible repair.
- Keep messages actionable: name the lost evidence and the preferred contract.
- Every behavior change requires focused valid and invalid fixtures. Follow [`no-runtime-typeof.scope.test.mjs`](rules/no-runtime-typeof.scope.test.mjs) for isolated Oxlint execution.
- Do not weaken a rule, broaden an exemption, or raise the baseline merely to admit inherited application code.
- Preserve repository-relative, deterministic diagnostics so the ratchet can fingerprint findings without line-number churn.

Run the focused test, `pnpm test:tools`, and `pnpm lint:anti-slop`. Report any check that cannot run and its exact prerequisite.
