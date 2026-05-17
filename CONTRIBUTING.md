# Contributing to Buffalo Projects

Buffalo Projects is an open-source project accelerator for students doing real work. Contributions should make the project workflow clearer, safer, faster, more accessible, or easier to reuse.

## Good Contributions

- Improve the first project workflow: `/join`, `/app`, projects, readiness, use, signals.
- Strengthen public project artifacts: `/b/[handle]`, `/b/[handle]/[project]`, examples, `project.md`, and the project rubric.
- Improve trust: privacy controls, security, rate limits, accessibility, tests, docs, and launch checks.
- Improve open-source readiness: contributor docs, issue templates, examples, roadmap clarity, and self-hosting notes.

Avoid widening the product into a generic student community, job board, portfolio template, or public project protocol before the core project workflow is stable.

## Development Setup

```bash
pnpm install
cp apps/web/.env.example apps/web/.env.local
pnpm dev
```

See [docs/DEVELOPMENT_GUIDE.md](./docs/DEVELOPMENT_GUIDE.md) for Firebase, emulator, and environment setup.

## Quality Gate

Before opening a PR, run:

```bash
pnpm check
```

For larger changes, also run the relevant unit tests and Playwright flow:

```bash
pnpm test
pnpm test:e2e -- --project=chromium
```

## Pull Request Standard

- Keep the change scoped to one product or technical outcome.
- Explain the user-visible project workflow impact.
- Include screenshots for UI changes.
- Add or update tests when changing behavior.
- Do not add fake activity, fake operators, fake vouches, or inflated public project signals.

## Open-Source Boundary

The hosted app can include private production services and operator workflows. Public contributor work should not expose private builder data, operator interactions, credentials, or internal partner assumptions.

Protocol and tooling ideas such as public schemas, CLI, GitHub Actions, and MCP capture are welcome as proposals, but implementation should wait until the core hosted project workflow is stable.
