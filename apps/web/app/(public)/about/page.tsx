import type { Metadata } from "next";
import Link from "next/link";

const SITE_URL = "https://buffaloprojects.com";

export const metadata: Metadata = {
  title: { absolute: "About Buffalo Projects" },
  description:
    "What Buffalo Projects is building for people learning and working with AI in Buffalo and Western New York, with an honest account of what exists today.",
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
      "A Buffalo-based project preparing a free, in-person Open Cohort for local people learning and building with AI, alongside free regional job and event indexes.",
  };

  return (
    <article className="mx-auto w-full max-w-[880px] px-5 pb-20 pt-10 sm:px-8 sm:pb-28 sm:pt-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <header>
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-tertiary">
          About / Buffalo and Western New York
        </p>
        <h1 className="mt-5 text-[40px] font-semibold leading-[0.98] tracking-[-0.045em] text-foreground sm:text-[60px]">
          Buffalo Projects helps local people find a practical way into AI.
        </h1>
        <p className="mt-7 border-l-2 border-blue-400 pl-5 text-[18px] leading-8 text-foreground sm:text-[20px]">
          The current plan is a free, in-person Open Cohort for people in
          Buffalo and Western New York who want to learn and build with AI.
          There are no announced dates and no active cohort today.
        </p>
      </header>

      <div className="mt-12 space-y-10 text-[15px] leading-7 text-foreground-secondary">
        <section>
          <h2 className="text-[26px] font-medium tracking-[-0.02em] text-foreground">
            What exists now
          </h2>
          <p className="mt-4">
            People can register interest in the planned cohort, search a free
            source-attributed Western New York jobs index, and browse an
            independently hosted events calendar. Buffalo Projects does not
            operate the listed jobs or external events.
          </p>
        </section>
        <section>
          <h2 className="text-[26px] font-medium tracking-[-0.02em] text-foreground">
            How the project changed
          </h2>
          <p className="mt-4">
            Earlier versions explored public work records, project discovery,
            and accelerator-style programs. That software remains part of the
            repository’s history, but it is not the current public promise. The
            present direction is narrower: make it easier for local people to
            learn together, find useful opportunities, and verify the source.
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
