# Buffalo Projects

**The durable home for student work, from lab reports to hackathon demos.**

Buffalo Projects is an open-source project accelerator for students doing real work across majors. It helps builders turn scattered projects, progress, evidence, milestones, and outcomes into dense project pages people can inspect, share, and act on.

The hosted product is the accelerator experience. The open-source repo makes the project standard inspectable: density rubric, examples, contribution process, and roadmap.

## How It Works

**Project workflow** - Capture one real project, structure evidence, diagnose density gaps, publish a project page, send it, and improve from signals.

**Platform layers** - Profiles, vouches, share assets, analytics, cohorts, and opportunities all support the same path: make the work credible, sendable, and stronger over time.

**Accelerator posture** - Cohorts create project velocity, opportunities route projects after they exist, and operator review stays private until real partners are active.

### What You Get

- **Project-backed profile** at `/b/[handle]` with projects, evidence, milestones, vouches, and subtle Buffalo attribution
- **Project pages** at `/b/[handle]/[project]` that answer what was built, what changed, what evidence exists, and what a reviewer should inspect
- **Compressed project flow** from first project capture to density checks, publish state, share links, and next action
- **GitHub sync** - connect once, and repos can become inspectable evidence
- **Vouches** - structured endorsements from people who witnessed your work
- **Project Density Score** - see missing clarity, evidence, specificity, recency, skill backing, outcomes, validation, and sendability
- **Project analytics** - see how often your profile is opened and what people click
- **Share/export assets** - profile links, project links, vouch requests, and copyable `project.md`

Cohorts are teased as project acceleration, not the core product wedge.

## Open Source Boundary

This repo is open-source project infrastructure for the hosted Buffalo Projects product. Contributions should strengthen the project workflow, examples, rubric, docs, accessibility, security, or production quality.

Protocol and tooling ideas such as a public `project.md` schema, CLI, GitHub Action, and MCP capture surfaces are on the roadmap, but they are intentionally not the v1 public promise.

## Tech Stack

| Area       | Tools                                                    |
| ---------- | -------------------------------------------------------- |
| Framework  | Next.js (App Router) + React 18                          |
| Language   | TypeScript                                               |
| Styling    | Tailwind CSS + Radix UI                                  |
| Backend    | Firebase (Auth, Firestore, Storage) + Next.js API routes |
| Deployment | Vercel                                                   |
| Testing    | Vitest + Playwright                                      |

## Getting Started

```bash
pnpm install
cp apps/web/.env.example apps/web/.env.local
pnpm dev
```

Open http://localhost:3000.

See [docs/DEVELOPMENT_GUIDE.md](./docs/DEVELOPMENT_GUIDE.md) for full setup.

## Commands

```bash
pnpm dev           # Dev server
pnpm build         # Production build
pnpm typecheck     # TypeScript across the app and packages
pnpm lint          # ESLint for the web app
pnpm test          # Unit tests + coverage
pnpm test:e2e      # E2E tests
pnpm check:deep    # Full quality gate
pnpm --filter @buffalo/cli lint:project examples/software-project.md
```

## Monorepo Shape

```text
apps/
  web/        # Next.js App Router product
  docs/       # Starlight-ready docs home
  cli/        # Local project.md linting and future tooling
  mcp/        # Reserved AI-facing tools package
packages/
  schema/     # Public Zod schemas for project/profile/vouch data
  projectmd/  # project.md serializer and filename helpers
  density/    # Pure project-density scoring
  core/       # Ports and service interfaces
  firebase/   # Firebase adapter boundary
  ui/         # Shared UI package placeholder
  config/     # Shared config package placeholder
examples/     # Copyable project.md examples across disciplines
```

The architectural rule is simple: domain packages do not import from `apps/web`,
and Next.js route handlers remain adapters around plain TypeScript services.

## Documentation

- [Docs Index](./docs/README.md) - where current docs live and how to read them
- [Development Guide](./docs/DEVELOPMENT_GUIDE.md) - setup, structure, commands
- [Architecture](./docs/ARCHITECTURE.md) - technical architecture and patterns
- [Product Docs](./docs/product/README.md) - direction, PRD, design, pages, and launch docs
- [Deployment](./docs/DEPLOYMENT.md) - Vercel + Firebase production runbook
- [Repo Cleanup Plan](./docs/REPO_CLEANUP.md) - staged cleanup after the monorepo migration
- [Package Map](./packages/README.md) - package ownership and boundaries
- [Wedge Strategy](./docs/WEDGES.md) - product wedge source of truth
- [Wedge Implementation Map](./docs/WEDGE_IMPLEMENTATION_MAP.md) - route/component/API alignment
- [UI/UX Polish Plan](./docs/UI_UX_POLISH_AND_DOCUMENTATION_PLAN.md) - frontend redesign, state, accessibility, and documentation execution plan
- [Platform Release Arc](./docs/PLATFORM_RELEASE_ARC.md) - project workflow release sequence and PR packages
- [Project Density Rubric](./docs/project-density-rubric.md) - density rubric
- [Roadmap](./ROADMAP.md) - public open-source and product sequencing
- [Contributing](./CONTRIBUTING.md) - how to contribute safely
- [Governance](./GOVERNANCE.md) - how product and contributor decisions are made

## Security

Report vulnerabilities to security@buffaloprojects.com. See [SECURITY.md](./SECURITY.md).

## License

MIT License. See [LICENSE](./LICENSE).
