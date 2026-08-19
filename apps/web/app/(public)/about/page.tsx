import type { Metadata } from "next";
import Link from "next/link";

const SITE_URL = "https://buffaloprojects.com";

export const metadata: Metadata = {
  title: { absolute: "About Buffalo Projects" },
  description:
    "How Buffalo Projects helps people find useful local opportunities and move unfinished work forward, with an honest account of what exists today.",
  alternates: { canonical: `${SITE_URL}/about` },
};

export default function AboutPage() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: "Buffalo Projects",
    url: SITE_URL,
    founder: { "@type": "Person", name: "Jacob Rhinehart" },
    areaServed: ["Buffalo, New York", "Western New York"],
    description:
      "A Buffalo-based project helping local people find useful opportunities and move unfinished work forward through free public utilities and a planned in-person working room.",
  };

  return (
    <article className="bp-system mx-auto w-full max-w-[1180px] bg-[var(--bp-field)] px-5 pb-20 pt-10 text-[var(--bp-text)] [box-shadow:0_0_0_100vmax_var(--bp-field)] [clip-path:inset(0_-100vmax)] sm:px-8 sm:pb-28 sm:pt-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <header className="grid gap-8 border-t-4 border-[var(--bp-signal-active)] pt-8 lg:grid-cols-[minmax(0,1fr)_13rem] lg:gap-20">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--bp-text-faint)]">
            About / Buffalo and Western New York
          </p>
          <h1 className="mt-5 max-w-[900px] text-[44px] font-semibold leading-[0.96] tracking-[-0.05em] text-[var(--bp-text)] sm:text-[68px]">
            Make it easier to make things happen in Buffalo.
          </h1>
          <p className="mt-7 max-w-[68ch] border-l-2 border-[var(--bp-signal-active)] pl-5 text-[18px] leading-8 text-[var(--bp-text)] sm:text-[20px]">
            Buffalo Projects helps people in Buffalo and Western New York see
            what exists, bring the unfinished thing, and move it forward.
          </p>
        </div>
        <aside className="border-t border-[var(--bp-border-strong)] pt-4 lg:border-t-0 lg:pt-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--bp-text-faint)]">
            Public direction
          </p>
          <p className="mt-3 text-[13px] leading-6 text-[var(--bp-text-muted)]">
            Free public utilities first. A useful working room next. Larger
            claims only after the work proves them.
          </p>
        </aside>
      </header>

      <div className="mt-16 max-w-[68ch] space-y-12 text-[16px] leading-8 text-[var(--bp-text-muted)]">
        <section>
          <h2 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--bp-text)]">
            What exists now
          </h2>
          <p className="mt-4">
            People can search a free, source-attributed Western New York jobs
            index, browse independently hosted events, use source-linked local
            guides, and register interest in a planned Open Cohort. Buffalo
            Projects does not operate the listed jobs or external events.
          </p>
          <div className="mt-5 flex flex-wrap gap-5 text-[13px]">
            <Link className="underline underline-offset-4" href="/">
              Explore the map
            </Link>
            <Link className="underline underline-offset-4" href="/open-cohort">
              See Open Cohort
            </Link>
          </div>
        </section>
        <section>
          <h2 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--bp-text)]">
            Bring the unfinished thing
          </h2>
          <p className="mt-4">
            The active test is a planned free, in-person room for people
            learning and building with AI. Bring a question, an unfinished idea,
            a project, or simply something you want to try. Beginners are
            welcome. There are no pitches, your work stays yours, and no dates
            or outcomes are claimed yet.
          </p>
        </section>
        <section>
          <h2 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--bp-text)]">
            Earn the next layer
          </h2>
          <p className="mt-4">
            Earlier versions explored public work records, project discovery,
            agent tools, and accelerator-style programs. That software remains
            useful history and possible infrastructure, not the current public
            promise. New tools and pathways should appear only after real rooms
            repeatedly show what people need to keep useful work moving.
          </p>
        </section>
        <section>
          <h2 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--bp-text)]">
            Who is responsible
          </h2>
          <p className="mt-4">
            Buffalo Projects was founded by Jacob Rhinehart in Buffalo, New
            York. The project publishes what it can support with evidence and
            labels plans as plans.
          </p>
        </section>
        <nav className="flex flex-wrap gap-5 border-t border-[var(--bp-border)] pt-8 text-[13px] text-[var(--bp-text)]">
          <Link
            className="focus-blue underline underline-offset-4"
            href="/methodology/jobs-and-events"
          >
            Read the publishing methodology
          </Link>
          <Link
            className="focus-blue underline underline-offset-4"
            href="/reports/buffalo-jobs-august-2026"
          >
            Read the August jobs report
          </Link>
        </nav>
      </div>
    </article>
  );
}
