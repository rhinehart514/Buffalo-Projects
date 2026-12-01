import { AccuracySection } from "./AccuracySection";
import { CorrectionsSection } from "./CorrectionsSection";

import { COVERAGE_LOG } from "@/jobs/coverageLog";
import { cn } from "@/lib/utils";
import { JOBS_ACCURACY_HISTORY } from "@/reports/accuracyHistory";
import { correctionLog } from "@/reports/corrections";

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

const prose = "text-base leading-7 text-[var(--bp-text-muted)]";
const subheading = "mt-6 text-base font-semibold text-[var(--bp-text)]";

/**
 * How jobs and events are published: the rules, which jobs count, the weekly
 * accuracy check and the corrections log. It was its own methodology page
 * until November 30, 2026; that address now lands here.
 */
export function MethodSection() {
  return (
    <section aria-labelledby="method" className="scroll-mt-24">
      <h2
        id="method"
        className="scroll-mt-24 text-xl font-semibold tracking-[-0.02em] text-[var(--bp-text)]"
      >
        How we publish jobs and events
      </h2>
      <p className={cn("mt-2", prose)}>
        Every public fact should be traceable to a credited source. Missing
        facts stay missing, and thin pages are kept out of the sitemap.
      </p>
      <ol className="mt-6">
        {steps.map(([title, description], index) => (
          <li
            key={title}
            className="grid gap-2 py-4 sm:grid-cols-[2rem_11rem_1fr] sm:gap-4"
          >
            <span className="text-sm font-semibold tabular-nums text-[var(--bp-signal-ink)]">
              {index + 1}
            </span>
            <h3 className="text-base font-semibold text-[var(--bp-text)]">
              {title}
            </h3>
            <p className="text-sm leading-6 text-[var(--bp-text-muted)]">
              {description}
            </p>
          </li>
        ))}
      </ol>

      <div id="coverage-rules" className={cn("mt-8 scroll-mt-24", prose)}>
        <h3 className="text-lg font-semibold text-[var(--bp-text)]">
          Which jobs we cover
        </h3>
        <p className="mt-4">
          Our coverage universe is our employer source list: every company on
          the 43North portfolio jobs board (43North requires the companies it
          invests in to operate in Buffalo), plus the employers and public
          bodies in our source registry, each checked to hire in Western New
          York. A company counts as a Western New York company only if it is on
          that list. We log every change to the list and to these rules below.
        </p>
        <h4 className={subheading}>Included</h4>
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
        <h4 className={subheading}>Excluded</h4>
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
        <h4 className={subheading}>How remote jobs are labeled and counted</h4>
        <p className="mt-2">
          A remote opening with no local office shows{" "}
          <strong className="text-[var(--bp-text)]">Remote (US)</strong> as its
          location on every card and job page. It never appears on a town page,
          and it is left out of the counts in the monthly jobs report and the
          Tech Hiring Pulse, which describe jobs located in Western New York.
          For search engines, these jobs are marked as remote and open to US
          applicants.
        </p>
        <h4 className={subheading}>Changes to coverage</h4>
        <ul className="mt-2 space-y-3">
          {COVERAGE_LOG.map((entry) => (
            <li key={`${entry.date}:${entry.change}`}>
              <time
                dateTime={entry.date}
                className="font-mono text-sm text-[var(--bp-text)]"
              >
                {entry.date}
              </time>{" "}
              {entry.change}
            </li>
          ))}
        </ul>
      </div>

      <AccuracySection history={JOBS_ACCURACY_HISTORY} />

      <CorrectionsSection entries={correctionLog()} />

      <p className={cn("mt-12", prose)}>
        A current label means the listing met the snapshot’s publication rules
        when checked; it does not guarantee that an employer or organizer has
        not changed the source since then. Coverage is broad, not exhaustive.
        The credited source is always final authority.
      </p>
      <p className="mt-6 text-sm leading-6 text-[var(--bp-text-muted)]">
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
  );
}
