# Buffalo Projects

**Turn real work into proof you can send.**

Buffalo Projects helps students compress scattered projects, progress, evidence, and outcomes into proof pages people can inspect, share, and act on.

## How It Works

**Proof workflow** - Capture one real project, attach evidence, diagnose what is missing, publish a proof page, and send it toward a goal.

**Platform layers** - Profiles, vouches, share assets, analytics, cohorts, and opportunities all support the same path: make the work credible, sendable, and stronger over time.

### What You Get

- **Project-backed profile** at `/b/[handle]` with projects, evidence, milestones, vouches, and subtle Buffalo attribution
- **Project proof views** at `/b/[handle]/[project]` that answer what was built, what proves it, and what a reviewer should inspect
- **Compressed proof flow** from first project capture to readiness, publish state, share links, and next action
- **GitHub sync** - connect once, and repos can become inspectable evidence
- **Vouches** - structured endorsements from people who witnessed your work
- **Proof readiness** - see missing clarity, evidence, specificity, recency, skill proof, outcome proof, validation, and application readiness
- **Proof analytics** - see how often your profile is opened and what people click
- **Share/export assets** - profile links, project links, vouch requests, and copyable `proof.md`

Cohorts are teased as proof acceleration, not the core product wedge.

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
- [Platform Release Arc](./docs/PLATFORM_RELEASE_ARC.md) - proof workflow release sequence and PR packages
- [Proof Rubric](./docs/proof-rubric.md) - readiness rubric

## Security

Report vulnerabilities to security@buffaloprojects.com. See [SECURITY.md](./SECURITY.md).

## License

MIT License. See [LICENSE](./LICENSE).
