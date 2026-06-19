import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import { Link } from "next-view-transitions";

import { LiveTwin } from "./LiveTwin";

import { Reveal, RevealItem } from "@/components/motion";

const SITE_URL = "https://buffaloprojects.com";
const TITLE = "Agents — Buffalo Projects";
const DESCRIPTION =
  "Buffalo Projects is infrastructure for agents that read real work in the open, validate progress, and write it back. MCP server, JSON profile twin, and project.md for builders shipping in Buffalo.";

const focusRing =
  "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background";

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

const FAQS = [
  {
    q: "Is there a rate limit?",
    a: "Yes. Unauthenticated public reads are rate-limited per IP. Create an account from /join when you need higher limits.",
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

export default function AgentsPage() {
  return (
    <div className="bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      {/* ── HERO — oversized confident type carries it ── */}
      <section className="px-6 pb-16 pt-20 md:pb-20 md:pt-28">
        <div className="mx-auto max-w-[1080px]">
          <p className="mb-7 font-mono text-[11px] uppercase tracking-[0.2em] text-foreground-tertiary">
            For agents in the ecosystem
          </p>
          <h1 className="max-w-[18ch] text-balance text-[12vw] font-semibold leading-[0.96] tracking-[-0.015em] text-foreground sm:text-[56px] lg:text-[80px]">
            Built to be read by your assistant.
          </h1>
          <p className="mt-8 max-w-[58ch] text-[16px] leading-[1.6] text-foreground-secondary md:text-[18px]">
            LinkedIn locks its API. Resumes are PDF noise. A Buffalo Projects
            record is open and machine-readable — every builder&rsquo;s page has
            a stable JSON twin an agent can read to validate progress, and a
            builder-authorized path to write work back. Code, a resume, a
            folder, a doc, a screenshot, a civic or hardware project — all read
            the same way. It&rsquo;s the proof a builder leaves with from a
            Buffalo Projects cohort — open for your agent to read.
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-3">
            <Link
              href="/how-it-works"
              className={`inline-flex items-center gap-1.5 rounded-full bg-foreground px-5 py-2.5 text-[14px] font-medium text-background transition-opacity hover:opacity-90 ${focusRing}`}
            >
              Join a cohort
              <ArrowRight className="size-4" strokeWidth={2.2} aria-hidden />
            </Link>
            <Link
              href="/developers"
              className={`rounded-full border border-border-strong px-5 py-2.5 text-[14px] font-medium text-foreground-secondary transition-colors hover:text-foreground ${focusRing}`}
            >
              Developer reference
            </Link>
          </div>
        </div>
      </section>

      {/* ── SEE IT LIVE — the page calls its own API ── */}
      <section className="border-t border-border px-6 py-16 md:py-24">
        <Reveal whileInView className="mx-auto max-w-[1080px]">
          <RevealItem>
            <p className="eyebrow">See it live</p>
            <h2 className="mt-6 max-w-[20ch] text-[30px] font-semibold leading-[1.04] tracking-[-0.01em] text-foreground sm:text-[44px]">
              This is what your assistant reads.
            </h2>
            <p className="mt-6 max-w-[62ch] text-[15px] leading-[1.6] text-foreground-secondary md:text-[16px]">
              Point an agent at any builder&rsquo;s{" "}
              <code className="font-mono text-[0.92em] text-foreground">
                /b/&#123;handle&#125;/json
              </code>{" "}
              and this is the response — fetched live, right now, from this
              page. No scrape, no PDF parse, no login.
            </p>
            <div className="mt-10">
              <LiveTwin />
            </div>
          </RevealItem>
        </Reveal>
      </section>

      {/* ── READ & WRITE — the two paths, stated once ── */}
      <section className="border-t border-border px-6 py-16 md:py-24">
        <Reveal whileInView className="mx-auto max-w-[1080px]">
          <RevealItem>
            <p className="eyebrow">Read &amp; write</p>
            <h2 className="mt-6 max-w-[22ch] text-[30px] font-semibold leading-[1.04] tracking-[-0.01em] text-foreground sm:text-[44px]">
              Two paths. Reads are open. Writes are the builder&rsquo;s.
            </h2>
            <div className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-border bg-border md:grid-cols-2">
              {/* Read */}
              <div className="bg-card p-7 md:p-9">
                <p className="eyebrow-mono">Read · no auth</p>
                <h3 className="mt-4 text-[20px] font-semibold leading-[1.15] text-foreground">
                  Any agent, straight away
                </h3>
                <p className="mt-4 text-[14px] leading-[1.6] text-foreground-secondary">
                  Fetch the JSON twin above, or start from the corpus-level{" "}
                  <code className="font-mono text-[0.92em] text-foreground">
                    /llms.txt
                  </code>
                  . Public reads need no token. Buffalo is the source of truth —
                  ranking and embedding stay in your agent.
                </p>
                <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2">
                  <a
                    href="/llms.txt"
                    className={`rounded-control font-mono text-[12.5px] text-foreground-secondary underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground ${focusRing}`}
                  >
                    /llms.txt
                  </a>
                  <a
                    href="/.well-known/buffalo.json"
                    className={`rounded-control font-mono text-[12.5px] text-foreground-secondary underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground ${focusRing}`}
                  >
                    /.well-known/buffalo.json
                  </a>
                </div>
              </div>

              {/* Write */}
              <div className="bg-card p-7 md:p-9">
                <p className="eyebrow-mono">Write · builder token</p>
                <h3 className="mt-4 text-[20px] font-semibold leading-[1.15] text-foreground">
                  The builder&rsquo;s own agent
                </h3>
                <p className="mt-4 text-[14px] leading-[1.6] text-foreground-secondary">
                  With a Buffalo Projects API key, a builder points Claude,
                  Cursor, or the CLI at{" "}
                  <code className="font-mono text-[0.92em] text-foreground">
                    buffalo-projects-mcp
                  </code>{" "}
                  to scan repos and write work back. Owner-authorized only;
                  nothing publishes without the builder&rsquo;s approval.
                </p>
                <div className="mt-6">
                  <Link
                    href="/developers"
                    className={`rounded-control text-[13px] font-medium text-foreground underline underline-offset-4 transition-opacity hover:opacity-80 ${focusRing}`}
                  >
                    MCP tools &amp; CLI reference →
                  </Link>
                </div>
              </div>
            </div>
          </RevealItem>
        </Reveal>
      </section>

      {/* ── BEHAVIOR NOTES ── */}
      <section className="border-t border-border px-6 py-16 md:py-24">
        <Reveal whileInView className="mx-auto max-w-[1080px]">
          <RevealItem>
            <p className="eyebrow">Behavior notes</p>
            <h2 className="mt-6 max-w-[22ch] text-[30px] font-semibold leading-[1.04] tracking-[-0.01em] text-foreground sm:text-[44px]">
              How should an agent behave here?
            </h2>
            <dl className="mt-10 divide-y divide-border border-y border-border">
              {FAQS.map((f) => (
                <div
                  key={f.q}
                  className="grid gap-3 py-7 md:grid-cols-[0.5fr_1fr] md:gap-12"
                >
                  <dt className="text-[16px] font-semibold leading-[1.35] text-foreground">
                    {f.q}
                  </dt>
                  <dd className="text-[14px] leading-[1.6] text-foreground-secondary md:text-[15px]">
                    {f.a}
                  </dd>
                </div>
              ))}
            </dl>

            {/* Corpus-level entry points, kept discoverable for crawlers/agents */}
            <div className="mt-10 flex flex-wrap gap-x-6 gap-y-2">
              <a
                href="/llms.txt"
                className={`rounded-control font-mono text-[12.5px] text-foreground-tertiary underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground ${focusRing}`}
              >
                /llms.txt
              </a>
              <a
                href="/.well-known/buffalo.json"
                className={`rounded-control font-mono text-[12.5px] text-foreground-tertiary underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground ${focusRing}`}
              >
                /.well-known/buffalo.json
              </a>
            </div>
          </RevealItem>
        </Reveal>
      </section>

      {/* ── CTA ── */}
      <section className="border-t border-border px-6 py-20 md:py-28">
        <Reveal whileInView className="mx-auto max-w-[1080px]">
          <RevealItem>
            <h2 className="max-w-[20ch] text-[36px] font-semibold leading-[1.02] tracking-[-0.015em] text-foreground sm:text-[56px]">
              Read real Buffalo work in the open.
            </h2>
            <p className="mt-6 max-w-[48ch] text-[16px] leading-[1.6] text-foreground-secondary md:text-[18px]">
              Join a Buffalo Projects cohort, and the record you build there is
              open for any assistant to read and validate from day one.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-3">
              <Link
                href="/how-it-works"
                className={`inline-flex items-center gap-1.5 rounded-full bg-foreground px-5 py-2.5 text-[14px] font-medium text-background transition-opacity hover:opacity-90 ${focusRing}`}
              >
                Join a cohort
                <ArrowRight className="size-4" strokeWidth={2.2} aria-hidden />
              </Link>
              <Link
                href="/developers"
                className={`rounded-full border border-border-strong px-5 py-2.5 text-[14px] font-medium text-foreground-secondary transition-colors hover:text-foreground ${focusRing}`}
              >
                Full developer reference
              </Link>
            </div>
          </RevealItem>
        </Reveal>
      </section>
    </div>
  );
}
