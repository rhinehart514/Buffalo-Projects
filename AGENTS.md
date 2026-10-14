# Working in this repository

The current product contract is in `docs/product/operating-model.md`; implementation ownership and acceptance cases are in `docs/roadmap/README.md`.
Preserve owner-controlled Projects, private WorkEntries, source provenance and independently operated Spaces. Public reads must never acquire private authority.
Build complete, tested changes inside the owning module. Coordinate edits to shared schemas, public MCP composition, navigation and workflows; do not duplicate existing storage or transports.
Keep documentation and tests with the behavior they describe. Record unavailable checks and observed failures without weakening release gates or inventing successful verification.
There is no hosted CI: lefthook runs staged-file checks on commit and related-test checks on push, and `pnpm verify` is the merge gate for `main` (see CONTRIBUTING.md). Report its summary, including any SKIP, as the check evidence.
Do not merge, deploy, expose a private repository, alter secrets, delete unrelated artifacts, or make partner commitments without explicit authorization.
