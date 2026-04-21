# Buffalo Projects

**Your work is the resume. Everything else is theater.**

Buffalo is an open-source accelerator for student entrepreneurs and differentiators. A project page that builds itself from your actual output, verified by people who witnessed it. Open to any student.

## How It Works

**Solo** — Sign up, connect GitHub, your project page starts building itself. No cohort needed. No commitment.

**Cohort** — 5 weeks. Small pods. Ship something real and walk away with proof and a network.

### What You Get

- **Project page** at `/b/[handle]` — auto-updates from GitHub with activity heatmaps, milestones, vouches, and matched opportunities
- **GitHub sync** — connect once, your page stays current (commits, releases, deploy status)
- **Vouches** — structured endorsements from people who witnessed your work
- **Opportunity matching** — jobs, grants, internships matched to your skills
- **View analytics** — see who's looking at your work
- **Badges** — embeddable "Buffalo Builder" badges for your README and projects

Cohort members also get workspaces, pod accountability, and demo days.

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

- [Development Guide](./docs/DEVELOPMENT_GUIDE.md) — setup, structure, commands
- [Architecture](./docs/ARCHITECTURE.md) — technical architecture and patterns
- [Deployment](./docs/DEPLOYMENT.md) — Vercel + Firebase production runbook

## Security

Report vulnerabilities to security@buffaloprojects.com. See [SECURITY.md](./SECURITY.md).

## License

MIT License. See [LICENSE](./LICENSE).
