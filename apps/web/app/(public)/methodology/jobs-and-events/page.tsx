import type { Metadata } from "next";
import Link from "next/link";

import { AccuracySection } from "./AccuracySection";
import { CorrectionsSection } from "./CorrectionsSection";
import { publicPage } from "./publicPage";

import reading from "@/components/public/PublicReading.module.css";
import { COVERAGE_LOG } from "@/jobs/coverageLog";
import { serializeJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata, PUBLIC_SITE_URL } from "@/lib/publicPages";
import { JOBS_ACCURACY_HISTORY } from "@/reports/accuracyHistory";
import { correctionLog } from "@/reports/corrections";

const SITE_URL = PUBLIC_SITE_URL;

export const metadata: Metadata = publicPageMetadata({
  title: {
    absolute: "Jobs and events publishing methodology — Buffalo Projects",
  },
  description:
    "How Buffalo Projects collects, checks, labels, indexes, and removes Buffalo and Western New York job and event listings.",
  path: publicPage.path,
});

const steps = [
  [
    "Collect",
    "Jobs come from credited employer career pages, official public sources, programs, staffing agencies, and local boards. Events come from the named organizer or a public organizer listing: any public event in Buffalo and Western New York with a date, a place, and the organizer's own page. Large calendars such as universities and the public library also carry internal meetings and class sessions, so AI keeps only the events the public can attend, and uncertain ones wait for a person.",
  ],
  [
    "Normalize without guessing",
    "Titles, locations, pay, work mode, employment type, dates, and source links are stored only when the published source supports them. Unknown is kept as unknown.",
  ],
  [
    "Check freshness",
    "The jobs snapshot records when each opening was checked and whether it was observed directly, checked at its source, or temporarily retained after a source failure. Job pages show the day Buffalo Projects first saw a listing, never as the employer's post date. Employer pages show how long closed postings stayed listed once at least ten have come down. Event pages show the last time Buffalo Projects successfully read the event's source (the organizer's feed, or the organizer's page for a hand-entered event), and say so when that is not recorded.",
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
    dateModified: "2026-10-26",
    isPartOf: { "@id": `${SITE_URL}/#organization` },
  };

  return (
    <article className={`bp-system ${reading["page"]}`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
      />
      <header className="border-t-4 border-[var(--bp-signal-active)] pt-8">
        <p className="eyebrow">Methodology / Updated October 26, 2026</p>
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

      <section
        id="coverage"
        className="mt-12 max-w-[68ch] text-[15px] leading-7 text-[var(--bp-text-muted)]"
      >
        <h2 className="text-[24px] font-semibold text-[var(--bp-text)]">
          Which jobs we cover
        </h2>
        <p className="mt-4">
          Our coverage universe is our employer source list: every company on
          the 43North portfolio jobs board (43North requires the companies it
          invests in to operate in Buffalo), plus the employers and public
          bodies in our source registry, each checked to hire in Western New
          York. A company counts as a Western New York company only if it is on
          that list. We log every change to the list and to these rules below.
        </p>
        <h3 className="mt-6 text-[16px] font-semibold text-[var(--bp-text)]">
          Included
        </h3>
        <ul className="mt-2 list-disc space-y-2 pl-5">
          <li>
            Openings at a place in Western New York (the eight counties: Erie,
            Niagara, Chautauqua, Cattaraugus, Allegany, Genesee, Orleans, and
            Wyoming), including hybrid roles and remote roles tied to a local
            office.
          </li>
          <li>
            Fully remote openings that US residents can apply for, at a Western
            New York company, even when the posting names no local place.
          </li>
        </ul>
        <h3 className="mt-6 text-[16px] font-semibold text-[var(--bp-text)]">
          Excluded
        </h3>
        <ul className="mt-2 list-disc space-y-2 pl-5">
          <li>
            On-site or hybrid openings located outside Western New York, even at
            a local company.
          </li>
          <li>
            Remote openings limited to other countries, or that never say who
            can apply.
          </li>
          <li>
            43North board listings posted more than 90 days ago, or more than 30
            days ago when we cannot confirm the employer&apos;s own posting.
          </li>
        </ul>
        <h3 className="mt-6 text-[16px] font-semibold text-[var(--bp-text)]">
          How remote jobs are labeled and counted
        </h3>
        <p className="mt-2">
          A remote opening with no local office shows{" "}
          <strong className="text-[var(--bp-text)]">Remote (US)</strong> as its
          location on every card and job page. It never appears on a town page,
          and it is left out of the counts in the monthly jobs report and the
          Tech Hiring Pulse, which describe jobs located in Western New York.
          For search engines, these jobs are marked as remote and open to US
          applicants.
        </p>
        <h3 className="mt-6 text-[16px] font-semibold text-[var(--bp-text)]">
          Changes to coverage
        </h3>
        <ul className="mt-2 space-y-3">
          {COVERAGE_LOG.map((entry) => (
            <li key={`${entry.date}:${entry.change}`}>
              <time
                dateTime={entry.date}
                className="font-mono text-[13px] text-[var(--bp-text)]"
              >
                {entry.date}
              </time>{" "}
              {entry.change}
            </li>
          ))}
        </ul>
      </section>

      <AccuracySection history={JOBS_ACCURACY_HISTORY} />

      <CorrectionsSection entries={correctionLog()} />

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
            href="/reports/buffalo-jobs/2026-09"
          >
            September 2026 Buffalo jobs report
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
