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
  Rail,
} from "@/components/ui-next";

const SITE_URL = "https://buffaloprojects.com";
const TITLE = "Agents — Buffalo Projects";
const DESCRIPTION =
  "Buffalo Projects is infrastructure for agents that read real work in the open, validate progress, and route opportunity. MCP server, JSON profile twin, and project.md for builders shipping in Buffalo.";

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

// Side-rail nav targets — labels point at the question-shaped section ids.
const SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "primitives", label: "The primitives" },
  { id: "wire-up", label: "Wire it up" },
  { id: "behavior", label: "Behavior notes" },
];

const PRIMITIVES = [
  {
    label: "MCP",
    title: "Builder-authorized MCP package",
    body: "Use buffalo-projects-mcp inside Claude, Cursor, or any MCP-compatible host when the builder provides a Buffalo Projects API key. It can scan projects and write work entries back to the builder's record.",
    href: "/developers",
    hrefLabel: "MCP reference",
  },
  {
    label: "JSON twin",
    title: "Every page has a JSON alternate",
    body: '/b/{handle}/json mirrors the page in a stable structure. Declared as a <link rel="alternate"> tag so agents discover it without sniffing.',
    href: "/developers",
    hrefLabel: "JSON profile",
  },
  {
    label: "project.md",
    title: "Canonical owner-sync markdown",
    body: "Authenticated builder tools can read and write project.md at /api/buffalo/projects/{projectId}/project-md. Public readers should start from the JSON packet.",
    href: "/developers",
    hrefLabel: "project.md format",
  },
  {
    label: "CLI",
    title: "Author from the terminal",
    body: "The CLI scans repos, logs work, and pushes from your shell through the same owner-authenticated API path as the MCP package.",
    href: "/developers",
    hrefLabel: "MCP reference",
  },
];

const FAQS = [
  {
    q: "Is there a rate limit?",
    a: "Yes. Unauthenticated public reads are rate-limited per IP. Create a free account from /join when you need higher limits.",
  },
  {
    q: "How do I respect private profiles?",
    a: "A profile or project that returns 404 without a ?token=… query is intentionally gated. Do not retry or guess tokens — treat as not-public.",
  },
  {
    q: "Which format should I read?",
    a: "Prefer the JSON twin at /b/{handle}/json or the MCP server. Treat the HTML page as the human view of the same data.",
  },
  {
    q: "Does Buffalo cache, embed, or rank candidates?",
    a: "No. Buffalo is the source of truth. Ranking and embedding live in your agent.",
  },
];

// FAQPage structured data — lets answer engines lift the Q&A directly (AEO).
const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQS.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

function RailLink({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      className="block rounded-control px-2.5 py-1.5 text-[13px] text-foreground-secondary transition-colors hover:bg-muted hover:text-foreground"
    >
      {children}
    </a>
  );
}

export default function AgentsPage() {
  return (
    <div className="bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      {/* HERO */}
      <section>
        <div className="mx-auto max-w-[1100px] px-6 pb-12 pt-20 md:px-10 md:pb-16 md:pt-28">
          <p className="eyebrow">For agents in the ecosystem</p>
          <h1 className="mt-6 text-balance text-[44px] font-semibold leading-[1.02] tracking-normal text-foreground sm:text-[64px] md:text-[80px]">
            Built to be read by your assistant.
          </h1>
          <p className="mt-7 max-w-[60ch] text-[16px] leading-[1.6] text-foreground-secondary md:text-[18px]">
            LinkedIn locks down its API. Resumes are PDF noise. Buffalo Projects
            is infrastructure for agents to read real work in the open, validate
            progress, and route opportunity — part of the execution layer for
            Buffalo&rsquo;s startup ecosystem. Each builder controls the
            surface: a JSON Work Velocity Packet per page, builder-authorized
            MCP, and lintable{" "}
            <code className="font-mono text-[0.92em] text-foreground">
              project.md
            </code>{" "}
            for owner-sync workflows.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/join">Show your work</Link>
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

      {/* DOCS BODY — sticky side rail + question-shaped sections */}
      <section className="border-t border-border">
        <div className="mx-auto grid max-w-[1100px] gap-x-12 gap-y-10 px-6 py-16 md:px-10 md:py-20 lg:grid-cols-[210px_1fr]">
          {/* Side rail */}
          <Rail
            title="On this page"
            className="hidden self-start lg:sticky lg:top-24 lg:block"
          >
            <nav className="flex flex-col gap-0.5">
              {SECTIONS.map((s) => (
                <RailLink key={s.id} href={`#${s.id}`}>
                  {s.label}
                </RailLink>
              ))}
            </nav>
            <div className="mt-4 flex flex-col gap-0.5 border-t border-border pt-4">
              <a
                href="/llms.txt"
                className="block rounded-control px-2.5 py-1.5 font-mono text-[12px] text-foreground-secondary transition-colors hover:bg-muted hover:text-foreground"
              >
                /llms.txt
              </a>
              <a
                href="/.well-known/buffalo.json"
                className="block rounded-control px-2.5 py-1.5 font-mono text-[12px] text-foreground-secondary transition-colors hover:bg-muted hover:text-foreground"
              >
                /.well-known/buffalo.json
              </a>
            </div>
          </Rail>

          {/* Content */}
          <div className="flex min-w-0 flex-col gap-16">
            {/* Overview */}
            <section id="overview" className="scroll-mt-24">
              <p className="eyebrow">Overview</p>
              <h2 className="mt-5 max-w-[24ch] text-[26px] font-semibold leading-[1.1] tracking-normal text-foreground sm:text-[32px]">
                What is Buffalo Projects, for an agent?
              </h2>
              <p className="mt-5 max-w-[62ch] text-[15px] leading-[1.6] text-foreground-secondary">
                Buffalo Projects is the canonical, machine-readable record of
                what a Buffalo builder has shipped — a stable JSON Work Velocity
                Packet, builder-authorized MCP, and a lintable{" "}
                <code className="font-mono text-[0.92em] text-foreground">
                  project.md
                </code>{" "}
                owner-sync path. Public agents read the real work straight from
                the JSON packet, not a scraped résumé.
              </p>
            </section>

            {/* Primitives */}
            <section id="primitives" className="scroll-mt-24">
              <p className="eyebrow">The primitives</p>
              <h2 className="mt-5 max-w-[24ch] text-[26px] font-semibold leading-[1.1] tracking-normal text-foreground sm:text-[32px]">
                How does an agent read a builder&rsquo;s work?
              </h2>
              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                {PRIMITIVES.map((p) => (
                  <Card
                    key={p.label}
                    variant="interactive"
                    padding="xl"
                    className="flex h-full flex-col"
                  >
                    <CardHeader>
                      <CardMeta>{p.label}</CardMeta>
                      <CardTitle as="h3" className="text-[19px]">
                        {p.title}
                      </CardTitle>
                      <CardDescription className="text-[13.5px]">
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
            </section>

            {/* Wire it up */}
            <section id="wire-up" className="scroll-mt-24">
              <p className="eyebrow">Wire it up</p>
              <h2 className="mt-5 max-w-[24ch] text-[26px] font-semibold leading-[1.1] tracking-normal text-foreground sm:text-[32px]">
                How do I connect my agent?
              </h2>
              <p className="mt-5 max-w-[62ch] text-[15px] leading-[1.6] text-foreground-secondary">
                Public readers should start with the JSON packet. Builders can
                point Claude, Cursor, or another MCP host at the
                buffalo-projects-mcp package when they want their own agent to
                write work back into the record.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Button asChild size="md">
                  <Link href="/developers">Open developer reference</Link>
                </Button>
                <Button asChild size="md" variant="ghost">
                  <a href="/llms.txt">Read /llms.txt</a>
                </Button>
              </div>
            </section>

            {/* Behavior notes */}
            <section id="behavior" className="scroll-mt-24">
              <p className="eyebrow">Behavior notes</p>
              <h2 className="mt-5 max-w-[24ch] text-[26px] font-semibold leading-[1.1] tracking-normal text-foreground sm:text-[32px]">
                How should an agent behave here?
              </h2>
              <dl className="mt-8 divide-y divide-border">
                {FAQS.map((f) => (
                  <div
                    key={f.q}
                    className="grid gap-3 py-6 first:pt-0 last:pb-0 md:grid-cols-[0.5fr_1fr] md:gap-10"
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
            </section>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-border">
        <div className="mx-auto max-w-[1100px] px-6 py-20 md:px-10 md:py-24">
          <h2 className="max-w-[24ch] text-[36px] font-semibold leading-[1.05] tracking-normal text-foreground sm:text-[52px]">
            Build on the execution layer for Buffalo.
          </h2>
          <p className="mt-5 max-w-[48ch] text-[16px] leading-[1.6] text-foreground-secondary">
            Read real work in the open, validate progress, and route
            opportunity. Show your work in under three minutes. Sensible API
            limits when you need them.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/join">Show your work</Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="/developers">Full developer reference</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
