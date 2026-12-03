import type { Metadata } from "next";
import Link from "next/link";

import { CITATION_KIT_PATH } from "@/citations/kit";
import { citationOccupations } from "@/citations/live";
import { OccupationPicker } from "@/citations/OccupationPicker";
import { SavedOccupations } from "@/citations/SavedOccupations";
import { ReadPage } from "@/components/patterns/ReadPage";
import { breadcrumbList, serializeJsonLd, webPageJsonLd } from "@/lib/jsonLd";
import {
  publicPageMetadata,
  publicPageUrl,
  PUBLIC_SITE_URL,
} from "@/lib/publicPages";
import { cn } from "@/lib/utils";
import { STATE_REGION_COUNTIES } from "@/reports/occupationBenchmarks";
import { DATA_JOBS_PATH } from "@/reports/openJobsData";

/** Posting counts follow the daily refresh. */
export const revalidate = 3600;

const TITLE = "Cite Buffalo jobs: a paragraph and sources for any occupation";
const DESCRIPTION =
  "Pick an occupation and copy a current paragraph for a grant, a story or a report: state employment, wages and outlook for Western New York beside the job postings Buffalo Projects read today, each with its citation.";

export const metadata: Metadata = publicPageMetadata({
  path: CITATION_KIT_PATH,
  title: { absolute: TITLE },
  description: DESCRIPTION,
});

const row = "grid gap-4 lg:grid-cols-4 lg:gap-8";
const label = "text-body font-medium text-ink";
const muted = "text-control leading-body text-ink-2";

export default function Page() {
  const occupations = citationOccupations();
  const breadcrumbs = breadcrumbList([
    { name: "Buffalo Projects", url: PUBLIC_SITE_URL },
    { name: "Buffalo Jobs Data", url: publicPageUrl(DATA_JOBS_PATH) },
    { name: "Cite", url: publicPageUrl(CITATION_KIT_PATH) },
  ]);
  return (
    <ReadPage>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd({
            "@context": "https://schema.org",
            ...breadcrumbs,
          }),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            webPageJsonLd({
              url: publicPageUrl(CITATION_KIT_PATH),
              name: TITLE,
              description: DESCRIPTION,
            }),
          ),
        }}
      />
      <article className="bp-system mx-auto w-full max-w-344 px-5 pb-24 pt-12 sm:px-8 sm:pt-16 lg:grid lg:grid-cols-[224px_minmax(0,1fr)] lg:gap-8">
        <header className="mb-10 lg:sticky lg:top-24 lg:mb-0 lg:self-start">
          <p className={muted}>
            <Link
              className="underline underline-offset-4"
              href={DATA_JOBS_PATH}
            >
              Buffalo Jobs Data
            </Link>
          </p>
          <h1 className="mt-4 text-number font-medium leading-tight tracking-display text-ink">
            Cite Buffalo jobs
          </h1>
          <p className="mt-3 text-body leading-body text-ink-2">
            Pick an occupation. Copy a paragraph for a grant, a story or a
            report, with the figures behind it and a citation for each source.
          </p>
          <p className={cn("mt-6", muted)}>Free. No account needed to copy.</p>
        </header>

        <div className="space-y-4 lg:space-y-8">
          <OccupationPicker occupations={occupations} />

          <section aria-labelledby="yours" className={cn(row, "pt-10")}>
            <h2 id="yours" className={label}>
              Your occupations
            </h2>
            <div className="max-w-176 lg:col-span-3">
              <SavedOccupations />
            </div>
          </section>

          <section aria-labelledby="sources" className={cn(row, "pt-10")}>
            <h2 id="sources" className={label}>
              Where the figures come from
            </h2>
            <div className={cn("max-w-176 space-y-3 lg:col-span-3", muted)}>
              <p>
                Employment, wages and the ten-year outlook are the New York
                State Department of Labor’s, for its Western New York region:{" "}
                {STATE_REGION_COUNTIES.slice(0, -1).join(", ")} and{" "}
                {STATE_REGION_COUNTIES.at(-1)} counties. They are public data
                and change about once a year.
              </p>
              <p>
                Posting counts, posted pay and days listed are Buffalo Projects’
                own, read every day from employers’ career sites across eight
                Western New York counties. A posting counts toward an occupation
                only when it has been coded to it, and part of the index is not
                coded yet, so these counts are a floor.
              </p>
              <p>
                The two cover different areas and measure different things. Each
                figure names its source, and the two are never combined.
              </p>
            </div>
          </section>
        </div>
      </article>
    </ReadPage>
  );
}
