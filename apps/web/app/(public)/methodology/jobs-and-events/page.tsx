import type { Metadata } from "next";
import Link from "next/link";

import { AccuracySection } from "./AccuracySection";

import reading from "@/components/public/PublicReading.module.css";
import { serializeJsonLd } from "@/lib/jsonLd";
import { JOBS_ACCURACY_HISTORY } from "@/reports/editions";

const SITE_URL = "https://buffaloprojects.com";

export const metadata: Metadata = {
  title: {
    absolute: "Jobs and events publishing methodology — Buffalo Projects",
  },
  description:
    "How Buffalo Projects collects, checks, labels, indexes, and removes Buffalo and Western New York job and event listings.",
  alternates: { canonical: `${SITE_URL}/methodology/jobs-and-events` },
};

const steps = [
  [
    "Collect",
    "Jobs come from credited employer career pages, official public sources, programs, staffing agencies, and local boards. Events come from the named organizer or a public organizer listing.",
  ],
  [
    "Normalize without guessing",
    "Titles, locations, pay, work mode, employment type, dates, and source links are stored only when the published source supports them. Unknown is kept as unknown.",
  ],
  [
    "Check freshness",
    "The jobs snapshot records when each opening was checked and whether it was observed directly, checked at its source, or temporarily retained after a source failure. Job pages show the day Buffalo Projects first saw a listing, never as the employer's post date. Employer pages show how long closed postings stayed listed once at least ten have come down. Event pages show when the organizer's feed was last read, and say so when that is not recorded.",
  ],
  [
    "Control indexing",
    "A job detail page is submitted for indexing only when it has at least seven useful source-backed facts. Employer, city, and sector collections need at least three current openings. Event pages need a future date.",
  ],
  [
    "Send people to the owner",
    "Applications and event confirmations happen at the credited source. Buffalo Projects does not represent the employer or organizer.",
  ],
] as const;

export default function MethodologyPage() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "Buffalo Projects jobs and events publishing methodology",
    url: `${SITE_URL}/methodology/jobs-and-events`,
    dateModified: "2026-10-19",
    isPartOf: { "@id": `${SITE_URL}/#organization` },
  };

  return (
    <article className={`bp-system ${reading["page"]}`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
      />
      <header className="border-t-4 border-[var(--bp-signal-active)] pt-8">
        <p className="eyebrow">Methodology / Reviewed August 14, 2026</p>
        <h1 className={reading["title"]}>
          How Buffalo Projects publishes jobs and events
        </h1>
        <p className={reading["introduction"]}>
          Every public fact should be traceable to a credited source. Missing
          facts stay missing, and thin pages are kept out of the sitemap.
        </p>
      </header>

      <ol className="mt-12 max-w-[940px] space-y-0 border-t border-[var(--bp-border)]">
        {steps.map(([title, description], index) => (
          <li
            key={title}
            className="grid gap-3 border-b border-[var(--bp-border)] py-7 sm:grid-cols-[50px_180px_1fr]"
          >
            <span className="eyebrow text-[var(--bp-signal-selected)]">
              0{index + 1}
            </span>
            <h2 className="text-[16px] font-semibold text-[var(--bp-text)]">
              {title}
            </h2>
            <p className="text-[14px] leading-6 text-[var(--bp-text-muted)]">
              {description}
            </p>
          </li>
        ))}
      </ol>

      <AccuracySection history={JOBS_ACCURACY_HISTORY} />

      <section className="mt-12 max-w-[68ch] text-[15px] leading-7 text-[var(--bp-text-muted)]">
        <h2 className="text-[24px] font-semibold text-[var(--bp-text)]">
          Limits
        </h2>
        <p className="mt-4">
          A current label means the listing met the snapshot’s publication rules
          when checked; it does not guarantee that an employer or organizer has
          not changed the source since then. Coverage is broad, not exhaustive.
          The credited source is always final authority.
        </p>
        <p className="mt-5">
          See the counts and known gaps in the{" "}
          <Link
            className="focus-blue text-foreground underline underline-offset-4"
            href="/reports/buffalo-jobs-august-2026"
          >
            August 2026 Buffalo jobs report
          </Link>
          .
        </p>
      </section>

      <section className="mt-12 max-w-[68ch] border-t border-[var(--bp-border)] pt-7 text-[13px] leading-6 text-[var(--bp-text-muted)]">
        <h2 className="text-[16px] font-semibold text-[var(--bp-text)]">
          Map credits
        </h2>
        <p className="mt-3">
          Map styles by{" "}
          <a
            className="underline underline-offset-4"
            href="https://openfreemap.org"
          >
            OpenFreeMap
          </a>
          , using the{" "}
          <a
            className="underline underline-offset-4"
            href="https://openmaptiles.org"
          >
            OpenMapTiles
          </a>{" "}
          schema and{" "}
          <a
            className="underline underline-offset-4"
            href="https://www.openstreetmap.org/copyright"
          >
            OpenStreetMap
          </a>{" "}
          data.
        </p>
      </section>
    </article>
  );
}
