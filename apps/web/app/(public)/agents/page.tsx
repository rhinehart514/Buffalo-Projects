import type { Metadata } from "next";
import Link from "next/link";

import {
  Button,
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardMeta,
  CardTitle,
  Surface,
} from "@/components/ui-next";

const SITE_URL = "https://buffaloprojects.com";
const TITLE = "Agents — Buffalo Projects";
const DESCRIPTION =
  "Buffalo Projects is built to be read by AI hiring agents. MCP server, JSON profile twin, project.md, and a CLI. Free, canonical, machine-readable.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE_URL}/agents`,
    siteName: "Buffalo Projects",
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
  alternates: {
    canonical: `${SITE_URL}/agents`,
    types: {
      "text/plain": `${SITE_URL}/llms.txt`,
      "application/json": `${SITE_URL}/.well-known/buffalo.json`,
    },
  },
  robots: { index: true, follow: true },
};

const MCP_CONFIG = `// ~/.claude/mcp.json
{
  "mcpServers": {
    "buffalo": {
      "url": "https://buffaloprojects.com/api/mcp"
    }
  }
}`;

const CURL_PROFILE = `curl https://buffaloprojects.com/b/{handle}/json \\
  -H "Accept: application/json"`;

const PRIMITIVES = [
  {
    label: "MCP",
    title: "Model Context Protocol server",
    body: "Drop the Buffalo MCP into Claude, Cursor, or any MCP-compatible host. Your agent can read schemas, templates, rubrics, and worked examples directly.",
    href: "/developers",
    hrefLabel: "MCP reference",
  },
  {
    label: "JSON twin",
    title: "Every proof page has a JSON alternate",
    body: '/b/{handle}/json mirrors the proof page in a stable structure. Declared as a <link rel="alternate"> tag so agents discover it without sniffing.',
    href: "/developers",
    hrefLabel: "JSON profile",
  },
  {
    label: "project.md",
    title: "Canonical markdown per project",
    body: "Each project has a machine-parseable project.md at /api/buffalo/projects/{projectId}/project-md. Versioned, lintable, and the source of truth for the proof page.",
    href: "/developers",
    hrefLabel: "project.md format",
  },
  {
    label: "CLI",
    title: "Author from the terminal",
    body: "buffalo login → init → lint → push. Auth is a browser hand-off into the OS keychain. Same shape on disk as in the API.",
    href: "/developers",
    hrefLabel: "CLI commands",
  },
  {
    label: "Programs feed",
    title: "Agent-readable opportunities",
    body: "/api/programs is a canonical feed of events, hackathons, cohorts, internships, fellowships, and grants. Posted by anyone via URL paste — Buffalo normalizes Lu.ma, Eventbrite, Linktree, and raw pages into one shape with honest provenance (json-ld | og | ai).",
    href: "/programs",
    hrefLabel: "Browse /programs",
  },
  {
    label: "Follows",
    title: "Mentor → builder follow graph",
    body: "Signed-in users follow builders. POST/DELETE /api/builders/{handle}/follow. When a builder ships, every follower is emailed (`follow.builderShipped`). My follows: GET /api/builder/me/follows.",
    href: "/mentors",
    hrefLabel: "How vouches + follows work",
  },
];

const SCHEMA_FIELDS = [
  {
    name: "handle",
    body: "Lowercase URL slug — the canonical profile identifier.",
  },
  { name: "name, oneLiner, bio", body: "Identity fields. Public-safe." },
  {
    name: "projects[]",
    body: "Shipped work. Each project carries title, summary, stack, status, demoUrl, repoUrl, evidence[].",
  },
  {
    name: "milestones[]",
    body: "Time-stamped events. GitHub-tagged commits create milestones idempotently when published.",
  },
  {
    name: "vouches[]",
    body: "Structured: contribution / outcome / relationship + author. Treat as primary signal.",
  },
  {
    name: "workEntries[]",
    body: "Granular updates inside a project (PRs, releases, public artifacts).",
  },
  {
    name: "githubStats",
    body: "Languages, top repos, recent commits, release cadence. Optional — only present if GitHub is connected.",
  },
];

const FAQS = [
  {
    q: "Is there a rate limit?",
    a: "Yes. Unauthenticated public reads are rate-limited per IP. Bring an API key (free, /signup) for higher limits.",
  },
  {
    q: "How do I respect private profiles?",
    a: "A profile or project that returns 404 without a ?token=… query is intentionally gated. Do not retry or guess tokens — treat as not-public.",
  },
  {
    q: "Does Buffalo cache, embed, or rank candidates?",
    a: "No. Buffalo is the source of truth. Ranking and embedding live in your agent.",
  },
  {
    q: "Can my hiring tool list itself as an org here?",
    a: "Yes. /discover/signup. Free.",
  },
  {
    q: "How are programs normalized?",
    a: "Buffalo tries JSON-LD Event first (Lu.ma, Eventbrite, many CMSes emit it), then OG metadata, then Claude (Haiku) for plain pages. The `extractedBy` field tells you which path was taken. Treat `ai` results as drafts.",
  },
  {
    q: "Can my agent post programs?",
    a: "Yes — `POST /api/programs/parse` then `POST /api/programs` with the returned draft. Auth required.",
  },
  {
    q: "Can my agent follow builders on behalf of a user?",
    a: "Yes — `POST /api/builders/{handle}/follow` with an auth token. The user receives `follow.builderShipped` emails when the followed builder publishes a milestone. Default-on for users with no preference set; respect `email.follows = false` if present.",
  },
];

export default function AgentsPage() {
  return (
    <div className="bg-background text-foreground">
      {/* HERO */}
      <section>
        <div className="mx-auto max-w-[1100px] px-6 pb-12 pt-20 md:px-10 md:pb-16 md:pt-28">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            For AI hiring agents
          </p>
          <h1 className="mt-6 text-balance text-[44px] font-semibold leading-[1.02] tracking-normal text-foreground sm:text-[64px] md:text-[80px]">
            Built to be read by your assistant.
          </h1>
          <p className="mt-7 max-w-[60ch] text-[16px] leading-[1.6] text-foreground-secondary md:text-[18px]">
            LinkedIn locks down its API. Resumes are PDF noise. Buffalo Projects
            is the canonical, machine-readable shape of a student who ships —
            MCP server, JSON twin per profile, lintable{" "}
            <code className="font-mono text-[0.92em] text-foreground">
              project.md
            </code>
            , and a CLI that round-trips the same schema your agent sees.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/signup">Get an API key</Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <a href="/llms.txt">Read /llms.txt</a>
            </Button>
            <Button asChild size="lg" variant="ghost">
              <a href="/.well-known/buffalo.json">/.well-known/buffalo.json</a>
            </Button>
          </div>
        </div>
      </section>

      {/* FOUR PRIMITIVES */}
      <section className="border-t border-border">
        <div className="mx-auto max-w-[1100px] px-6 py-20 md:px-10 md:py-24">
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            Four primitives
          </p>
          <h2 className="mt-5 max-w-[24ch] text-[28px] font-semibold leading-[1.05] tracking-normal text-foreground sm:text-[36px]">
            Everything your agent needs to source from Buffalo.
          </h2>

          <div className="mt-10 grid gap-3 md:grid-cols-2">
            {PRIMITIVES.map((p) => (
              <Card
                key={p.label}
                variant="interactive"
                padding="xl"
                className="flex h-full flex-col"
              >
                <CardHeader>
                  <CardMeta>{p.label}</CardMeta>
                  <CardTitle as="h3" className="text-[20px]">
                    {p.title}
                  </CardTitle>
                  <CardDescription className="text-[14px]">
                    {p.body}
                  </CardDescription>
                </CardHeader>
                <CardFooter className="mt-auto">
                  <Link
                    href={p.href}
                    className="inline-flex items-center gap-1.5 text-[13px] font-medium text-foreground underline underline-offset-4 hover:text-foreground/80"
                  >
                    {p.hrefLabel} →
                  </Link>
                </CardFooter>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* WIRE IT UP */}
      <section className="border-t border-border bg-muted/45">
        <div className="mx-auto max-w-[1100px] px-6 py-20 md:px-10 md:py-24">
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            Wire it up
          </p>
          <h2 className="mt-5 text-[28px] font-semibold leading-[1.05] tracking-normal text-foreground sm:text-[36px]">
            Two ways to consume Buffalo.
          </h2>

          <div className="mt-10 grid gap-8 md:grid-cols-2">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-foreground-secondary">
                1 · MCP host config
              </p>
              <Surface
                as="pre"
                variant="panel"
                radius="lg"
                padding="lg"
                className="mt-3 overflow-x-auto font-mono text-[12.5px] leading-[1.7] text-foreground-secondary md:text-[13.5px]"
              >
                {MCP_CONFIG}
              </Surface>
            </div>
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-foreground-secondary">
                2 · Direct JSON fetch
              </p>
              <Surface
                as="pre"
                variant="panel"
                radius="lg"
                padding="lg"
                className="mt-3 overflow-x-auto font-mono text-[12.5px] leading-[1.7] text-foreground-secondary md:text-[13.5px]"
              >
                {CURL_PROFILE}
              </Surface>
            </div>
          </div>
        </div>
      </section>

      {/* SHAPE OF A PROFILE */}
      <section className="border-t border-border">
        <div className="mx-auto max-w-[1100px] px-6 py-20 md:px-10 md:py-24">
          <div className="grid gap-12 md:grid-cols-[0.45fr_1fr] md:gap-20">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
                Shape of a profile
              </p>
              <h2 className="mt-5 text-[28px] font-semibold leading-[1.05] tracking-normal text-foreground sm:text-[36px]">
                Stable fields, agent-friendly.
              </h2>
              <p className="mt-5 max-w-[36ch] text-[14px] leading-[1.55] text-foreground-secondary">
                The shape your agent gets from{" "}
                <code className="font-mono text-foreground">
                  /b/{"{handle}"}/json
                </code>
                , from the MCP server, and from the CLI is the same shape.
                Vouches and projects are first-class.
              </p>
            </div>
            <Surface
              variant="panel"
              radius="lg"
              padding="md"
              className="divide-y divide-border"
            >
              {SCHEMA_FIELDS.map((f) => (
                <div
                  key={f.name}
                  className="grid grid-cols-1 gap-2 py-4 first:pt-2 last:pb-2 md:grid-cols-[220px_1fr] md:gap-8"
                >
                  <code className="font-mono text-[12.5px] text-foreground md:text-[13px]">
                    {f.name}
                  </code>
                  <p className="text-[13.5px] leading-[1.55] text-foreground-secondary">
                    {f.body}
                  </p>
                </div>
              ))}
            </Surface>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-border bg-muted/45">
        <div className="mx-auto max-w-[1100px] px-6 py-20 md:px-10 md:py-24">
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            FAQ for agents
          </p>
          <h2 className="mt-5 text-[28px] font-semibold leading-[1.05] tracking-normal text-foreground sm:text-[36px]">
            Behavior notes.
          </h2>
          <dl className="mt-10 divide-y divide-border">
            {FAQS.map((f) => (
              <div
                key={f.q}
                className="grid gap-3 py-6 first:pt-0 last:pb-0 md:grid-cols-[0.55fr_1fr] md:gap-12"
              >
                <dt className="text-[15px] font-semibold leading-[1.35] text-foreground">
                  {f.q}
                </dt>
                <dd className="text-[14px] leading-[1.6] text-foreground-secondary">
                  {f.a}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-border">
        <div className="mx-auto max-w-[1100px] px-6 py-20 md:px-10 md:py-24">
          <h2 className="max-w-[22ch] text-[36px] font-semibold leading-[1.05] tracking-normal text-foreground sm:text-[52px]">
            Ship your hiring agent on Buffalo.
          </h2>
          <p className="mt-5 max-w-[44ch] text-[16px] leading-[1.6] text-foreground-secondary">
            Get an API key in under a minute. Free, with sensible rate limits.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/signup">Get an API key</Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="/developers">Full developer reference</Link>
            </Button>
            <Button asChild size="lg" variant="ghost">
              <Link href="/example">See a live proof page</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
