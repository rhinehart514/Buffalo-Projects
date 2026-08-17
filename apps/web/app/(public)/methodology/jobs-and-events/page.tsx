import type { Metadata } from "next";
import Link from "next/link";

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
    "The jobs snapshot records when each opening was checked and whether it was observed directly, checked at its source, or temporarily retained after a source failure.",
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
    dateModified: "2026-08-14",
    isPartOf: { "@id": `${SITE_URL}/#organization` },
  };

  return (
    <article className="bp-system mx-auto w-full max-w-[880px] bg-[#f7f6f2] px-5 pb-20 pt-10 text-[#101522] [box-shadow:0_0_0_100vmax_#f7f6f2] [clip-path:inset(0_-100vmax)] sm:px-8 sm:pb-28 sm:pt-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <header>
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-tertiary">
          Methodology / Reviewed August 14, 2026
        </p>
        <h1 className="mt-5 text-[40px] font-semibold leading-[0.98] tracking-[-0.045em] text-foreground sm:text-[60px]">
          How Buffalo Projects publishes jobs and events
        </h1>
        <p className="mt-7 border-l-2 border-blue-400 pl-5 text-[18px] leading-8 text-foreground sm:text-[20px]">
          Every public fact should be traceable to a credited source. Missing
          facts stay missing, and thin pages are kept out of the sitemap.
        </p>
      </header>

      <ol className="mt-12 space-y-0 border-t border-border">
        {steps.map(([title, description], index) => (
          <li
            key={title}
            className="grid gap-3 border-b border-border py-7 sm:grid-cols-[50px_180px_1fr]"
          >
            <span className="font-mono text-[11px] text-foreground-tertiary">
              0{index + 1}
            </span>
            <h2 className="text-[16px] font-medium text-foreground">{title}</h2>
            <p className="text-[14px] leading-6 text-foreground-secondary">
              {description}
            </p>
          </li>
        ))}
      </ol>

      <section className="mt-12 text-[14px] leading-7 text-foreground-secondary">
        <h2 className="text-[24px] font-medium text-foreground">Limits</h2>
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
    </article>
  );
}
