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
} from "@/components/ui-next";

const SITE_URL = "https://buffaloprojects.com";
const TITLE = "Agents — Buffalo Projects";
const DESCRIPTION =
  "Buffalo Projects is built to be read by AI hiring agents. MCP server, JSON profile twin, project.md, and a CLI for builders shipping in Buffalo.";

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
    q: "Does Buffalo cache, embed, or rank candidates?",
    a: "No. Buffalo is the source of truth. Ranking and embedding live in your agent.",
  },
  {
    q: "Can my hiring tool list itself as an org here?",
    a: "Yes. /discover/signup.",
  },
];

export default function AgentsPage() {
  return (
    <div className="bg-background text-foreground">
      {/* HERO */}
      <section>
        <div className="mx-auto max-w-[1100px] px-6 pb-12 pt-20 md:px-10 md:pb-16 md:pt-28">
          <p className="eyebrow">For AI hiring agents</p>
          <h1 className="mt-6 text-balance text-[44px] font-semibold leading-[1.02] tracking-normal text-foreground sm:text-[64px] md:text-[80px]">
            Built to be read by your assistant.
          </h1>
          <p className="mt-7 max-w-[60ch] text-[16px] leading-[1.6] text-foreground-secondary md:text-[18px]">
            LinkedIn locks down its API. Resumes are PDF noise. We make it easy
            for AI hiring tools to read a Buffalo builder&rsquo;s profile and
            see exactly what they&rsquo;ve shipped — MCP server, JSON twin per
            profile, lintable{" "}
            <code className="font-mono text-[0.92em] text-foreground">
              project.md
            </code>
            , and a CLI that round-trips the same schema your agent sees.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/join">Create your proof page</Link>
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
          <p className="eyebrow">Four primitives</p>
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

      {/* REFERENCE POINTER */}
      <section className="border-t border-border bg-muted/45">
        <div className="mx-auto max-w-[1100px] px-6 py-16 md:px-10 md:py-20">
          <p className="eyebrow">Wire it up</p>
          <h2 className="mt-5 max-w-[28ch] text-[24px] font-semibold leading-[1.1] tracking-normal text-foreground sm:text-[30px]">
            MCP config, JSON shape, and CLI commands live in the developer
            reference.
          </h2>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild size="md">
              <Link href="/developers">Open developer reference</Link>
            </Button>
            <Button asChild size="md" variant="ghost">
              <a href="/llms.txt">Read /llms.txt</a>
            </Button>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-border bg-muted/45">
        <div className="mx-auto max-w-[1100px] px-6 py-20 md:px-10 md:py-24">
          <p className="eyebrow">FAQ for agents</p>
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
            Create a proof page in under three minutes. Sensible API limits when
            you need them.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/join">Create your proof page</Link>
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
