# Archived Docs

These files are historical planning material. They are useful for context, but
they are not current setup, implementation, or contributor instructions.

Some archived files still mention the pre-monorepo layout (`app/`, `src/`,
`public/`) or old npm commands. Check current guidance in:

- [Development Guide](../DEVELOPMENT_GUIDE.md)
- [Architecture](../ARCHITECTURE.md)
- [Repo Cleanup Plan](../REPO_CLEANUP.md)

## Archive Policy

Archived files stay only when they preserve useful product, implementation, or
decision history. They should not be linked as setup instructions, launch gates,
or source-of-truth product requirements.

When an archived document is superseded by a current file, prefer updating the
current file instead of editing the archive.

## Inventory

### Historical Product And Program Strategy

- `26_ACCELERATOR_PLANNING.md`
- `BUFFALO_ACCELERATOR_PLAN.md`
- `BUFFALO_BUILD_PLAN.md`
- `MISSION.md`
- `PRIVACY_CHARTER.md`
- `STANDALONE_PROGRAMS.md`
- `buffalo-curriculum-one-pager.md`
- `buffalo-facilitator-runbook-v1.md`

These preserve earlier positioning, cohort, accelerator, and program-design
thinking. Use them as context only; current product strategy lives in
`docs/WEDGES.md`, `docs/WEDGE_IMPLEMENTATION_MAP.md`, and `docs/product/`.

### Superseded Contributor And Operations Guides

- `AI_CONTEXT.md`
- `CLAUDE_DESKTOP_MCP_SETUP.md`
- `CONTRIBUTING.md`
- `DNS_SETUP_GUIDE.md`
- `GOVERNANCE.md`
- `MCP_SETUP.md`
- `MONITORING_SETUP_GUIDE.md`
- `PRODUCTION_CHECKLIST.md`
- `SECURITY_FIREBASE.md`
- `SECURITY_VERIFICATION.md`
- `TERMINOLOGY.md`
- `UI_UX_TESTING_GUIDE.md`
- `SECURITY_REVIEW.md`

These are retained for traceability, but they contain old paths, old commands,
or old operating assumptions. Current contributor, governance, security,
testing, deployment, and architecture guidance lives at the repo root and in
`docs/`. The security review records the archive cleanup scan for credential
and sensitive setup risks.

### Historical Reports, Status, And TODOs

- `IMPORT_INTEGRATION_TEST_REPORT.md`
- `NEXT_MIGRATION_CHECKLIST.md`
- `STATUS.md`
- `TODO.md`
- `planning/`
- `goals/`

These are old work records and migration notes. Do not treat unchecked items in
these files as current backlog unless they are re-opened in `docs/REPO_CLEANUP.md`
or a current issue.

## Archived Spec Families

- [Mobile/PWA specs](./specs/mobile/00-README.md) - deferred PWA, push,
  offline, responsive, and media-capture planning.
- [Backend deferred specs](./specs/backend/README.md) - partner, verifier,
  matcher, and federation planning.
- [Testing specs](./specs/testing/00-README.md) - broad testing strategy,
  fixtures, CI, and E2E planning superseded by the current testing guide.
