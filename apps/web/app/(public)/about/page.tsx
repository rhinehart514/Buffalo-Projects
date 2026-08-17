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
    <article className="bp-system mx-auto w-full max-w-[880px] bg-[#f7f6f2] px-5 pb-20 pt-10 text-[#101522] [box-shadow:0_0_0_100vmax_#f7f6f2] [clip-path:inset(0_-100vmax)] sm:px-8 sm:pb-28 sm:pt-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <header>
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-tertiary">
          About / Buffalo and Western New York
        </p>
        <h1 className="mt-5 text-[40px] font-semibold leading-[0.98] tracking-[-0.045em] text-foreground sm:text-[60px]">
          Make it easier to make things happen in Buffalo.
        </h1>
        <p className="mt-7 border-l-2 border-blue-400 pl-5 text-[18px] leading-8 text-foreground sm:text-[20px]">
          Buffalo Projects helps people in Buffalo and Western New York see what
          exists, bring the unfinished thing, and move it forward.
        </p>
      </header>

      <div className="mt-12 space-y-10 text-[15px] leading-7 text-foreground-secondary">
        <section>
          <h2 className="text-[26px] font-medium tracking-[-0.02em] text-foreground">
            What exists now
          </h2>
          <p className="mt-4">
            People can search a free, source-attributed Western New York jobs
            index, browse independently hosted events, use source-linked local
            guides, and register interest in a planned Open Cohort. Buffalo
            Projects does not operate the listed jobs or external events.
          </p>
        </section>
        <section>
          <h2 className="text-[26px] font-medium tracking-[-0.02em] text-foreground">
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
          <h2 className="text-[26px] font-medium tracking-[-0.02em] text-foreground">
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
          <h2 className="text-[26px] font-medium tracking-[-0.02em] text-foreground">
            Who is responsible
          </h2>
          <p className="mt-4">
            Buffalo Projects was founded by Jacob Rhinehart in Buffalo, New
            York. The project publishes what it can support with evidence and
            labels plans as plans.
          </p>
        </section>
        <nav className="flex flex-wrap gap-5 border-t border-border pt-8 text-[13px]">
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
