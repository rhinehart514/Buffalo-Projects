# Buffalo Projects

**Turn your real student projects into dense, sendable pages that make people actually believe you built something.**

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
npm install
cp .env.example .env.local   # Add Firebase, GitHub OAuth, Resend credentials
npm run dev                  # http://localhost:3000
```

See [docs/DEVELOPMENT_GUIDE.md](./docs/DEVELOPMENT_GUIDE.md) for full setup.

## Commands

```bash
npm run dev           # Dev server
npm run build         # Production build
npm run typecheck     # TypeScript
npm run lint          # ESLint (zero warnings)
npm run test          # Unit tests + coverage
npm run test:e2e      # E2E tests
npm run check:deep    # Full quality gate
```

## Documentation

- [Development Guide](./docs/DEVELOPMENT_GUIDE.md) - setup, structure, commands
- [Architecture](./docs/ARCHITECTURE.md) - technical architecture and patterns
- [Deployment](./docs/DEPLOYMENT.md) - Vercel + Firebase production runbook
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
