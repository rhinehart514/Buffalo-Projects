# Buffalo Projects

**A profile that proves what you built.**

Buffalo Projects helps students turn projects, progress, evidence, and outcomes into a profile people can inspect and share.

## How It Works

**Profile** - Create a profile, add projects, attach proof, and share one link that makes the work easier to inspect.

**Proof acceleration** - Cohorts, advanced share goals, and opportunity workflows can strengthen or reuse the proof after the profile exists.

### What You Get

- **Project-backed profile** at `/b/[handle]` with projects, evidence, milestones, vouches, and subtle Buffalo attribution
- **Project proof views** at `/b/[handle]/[project]` that answer what was built, what proves it, and what a reviewer should inspect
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
- [Proof Rubric](./docs/proof-rubric.md) - readiness rubric

## Security

Report vulnerabilities to security@buffaloprojects.com. See [SECURITY.md](./SECURITY.md).

## License

MIT License. See [LICENSE](./LICENSE).
