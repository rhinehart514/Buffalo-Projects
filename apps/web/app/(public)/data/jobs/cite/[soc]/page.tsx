import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { DATA_LICENSE } from "../../publicPage";

import {
  FigureCaption,
  FigureTile,
  JobUnitsDiagram,
  PostingUnitsDiagram,
  WageLadderDiagram,
} from "@/citations/Diagrams";
import styles from "@/citations/diagrams.module.css";
import { outlookHeadline, thousands } from "@/citations/diagramSeries";
import { CITATION_KIT_PATH, citationKitText } from "@/citations/kit";
import { citationDiagrams, citationKit } from "@/citations/live";
import { SaveOccupation } from "@/citations/SaveOccupation";
import { CopyButton } from "@/components/common/CopyButton";
import { Link } from "@/components/common/Link";
import { DetailHead, DetailPage } from "@/components/patterns/Detail";
import { ONET_ATTRIBUTION } from "@/jobs/occupations";
import {
  breadcrumbList,
  BUFFALO_PROJECTS_ORGANIZATION,
  JOBS_DATA_LICENSE_URL,
  serializeJsonLd,
  WESTERN_NEW_YORK,
} from "@/lib/jsonLd";
import { publicPageMetadata, publicPageUrl } from "@/lib/publicPages";
import { metaDescription } from "@/lib/searchSnippet";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { cn } from "@/lib/utils";
import { readBuffaloNowProjection } from "@/queries/buffaloNow";
import { DATA_JOBS_PATH } from "@/reports/openJobsData";
import { formatBuffaloDate } from "@/time/buffaloDate";

/** Posting counts follow the daily refresh, which deploys. */
export const revalidate = 86400;

/**
 * Every occupation the state reports is built, and no other code is a page:
 * under the public layout's streaming shell an unknown code that rendered on
 * demand would answer 200 with a not-found body, which a citation must not.
 * Occupations with no posting today are built too and stay out of the index.
 */
export const dynamicParams = true;

/**
 * Nothing is prebuilt: pages render on first request and stay cached (ISR).
 * Prebuilding every one made App Hosting deploys spend ten minutes rendering
 * pages most visitors never open. Unknown params still 404 through notFound().
 */
export function generateStaticParams(): Array<{ soc: string }> {
  return [];
}

interface Props {
  params: Promise<{ soc: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { soc } = await params;
  const kit = citationKit(soc, await readBuffaloNowProjection());
  if (!kit) {
    notFound();
  }
  // Said the way people ask an assistant ("software developer salary in
  // Buffalo"): on 12/15 agents searched that and never saw this page.
  const median = citationDiagrams(soc)?.benchmark.medianWage ?? null;
  const salary =
    median === null
      ? "salary"
      : `salary ($${median.toLocaleString("en-US")} median)`;
  return publicPageMetadata({
    path: kit.path,
    title: {
      absolute: `${kit.title} in Buffalo, NY: ${salary}, jobs and outlook`,
    },
    description: metaDescription(kit.paragraph),
    // A page with none of our own postings only repeats the state's figures.
    robots: { index: kit.openings > 0, follow: true },
  });
}

const whole = (value: number) => value.toLocaleString("en-US");
const row = "grid gap-4";
const label = "font-display text-title leading-snug tracking-display text-ink";
const muted = "text-control text-ink-2";

export default async function Page({ params }: Props) {
  const { soc } = await params;
  const kit = citationKit(soc, await readBuffaloNowProjection());
  const diagrams = citationDiagrams(soc);
  if (!kit || !diagrams) {
    notFound();
  }
  const { benchmark, years, jobs, ladder } = diagrams;
  const { projection } = benchmark;
  const headline = outlookHeadline(benchmark, years.projected);
  const sourceName = new Map(
    kit.sources.map((source) => [source.id, source.name]),
  );
  const breadcrumbs = breadcrumbList([
    { name: "Buffalo Projects", url: PUBLIC_SITE_URL },
    { name: "Buffalo Jobs Data", url: publicPageUrl(DATA_JOBS_PATH) },
    { name: "Cite", url: publicPageUrl(CITATION_KIT_PATH) },
    { name: kit.title, url: publicPageUrl(kit.path) },
  ]);
  let figure = 0;
  return (
    <>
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
          __html: serializeJsonLd({
            "@context": "https://schema.org",
            "@type": "Dataset",
            name: `${kit.title} in Buffalo and Western New York: employment, wages, outlook and postings`,
            description: kit.paragraph,
            url: publicPageUrl(kit.path),
            keywords: [
              kit.title,
              "Buffalo jobs",
              "Western New York wages",
              "occupation outlook",
            ],
            license: JOBS_DATA_LICENSE_URL,
            isAccessibleForFree: true,
            dateModified: kit.asOf,
            spatialCoverage: WESTERN_NEW_YORK,
            creator: BUFFALO_PROJECTS_ORGANIZATION,
            publisher: BUFFALO_PROJECTS_ORGANIZATION,
            isBasedOn: kit.sources.map((source) => source.url),
            measurementTechnique: publicPageUrl("/methodology/jobs-and-events"),
          }),
        }}
      />
      <DetailPage
        trail={[
          { label: "Buffalo Projects", href: "/" },
          { label: "Buffalo Jobs Data", href: DATA_JOBS_PATH },
          { label: "Cite", href: CITATION_KIT_PATH },
          { label: kit.title },
        ]}
      >
        <article>
          <DetailHead
            title={kit.title}
            lede="A paragraph, its figures and a citation for each source."
          >
            <div className="flex flex-wrap items-center gap-2">
              <CopyButton
                text={citationKitText(kit)}
                label="Copy with sources"
              />
              <CopyButton
                text={kit.paragraph}
                label="Copy paragraph only"
                variant="ghost"
                size="sm"
              />
            </div>
            <div>
              <SaveOccupation socCode={kit.socCode} />
            </div>
            <p className={muted}>
              SOC {kit.socCode}
              <br />
              {kit.openings > 0 ? (
                <>
                  Postings read{" "}
                  <time dateTime={kit.asOf}>{formatBuffaloDate(kit.asOf)}</time>
                </>
              ) : (
                "State figures only. No open posting is coded to this occupation today."
              )}
            </p>
          </DetailHead>

          <div className="space-y-8">
            {jobs && headline ? (
              <div className={row}>
                <figure
                  className={cn(
                    "flex min-h-105 flex-col justify-between gap-10 p-6 sm:p-8",
                    styles["plate"],
                    styles["enter"],
                  )}
                >
                  <div className="flex items-start justify-between gap-4 text-control leading-body">
                    <div className="flex flex-wrap gap-2">
                      <span className={cn("px-3 py-1", styles["chip"])}>
                        NYS Department of Labor
                      </span>
                      <span className={cn("px-3 py-1", styles["chip"])}>
                        Western New York
                      </span>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 whitespace-nowrap",
                        styles["plateMuted"],
                      )}
                    >
                      Fig. {(figure += 1)}
                    </span>
                  </div>
                  <figcaption>
                    <p className="text-hero leading-tight tracking-display">
                      {headline}
                    </p>
                    <p
                      className={cn(
                        "mt-3 max-w-136 text-body leading-body",
                        styles["plateMuted"],
                      )}
                    >
                      {projection
                        ? `The state projects ${whole(projection.base)} jobs in ${years.base} becoming ${whole(projection.projected)} in ${years.projected}.`
                        : "The state counts these jobs in its Western New York region and publishes no projection for them."}
                    </p>
                  </figcaption>
                  <div>
                    <JobUnitsDiagram units={jobs} />
                    <p
                      className={cn(
                        "mt-4 flex flex-wrap justify-between gap-x-6 text-control leading-body",
                        styles["plateMuted"],
                      )}
                    >
                      <span>
                        One square is {whole(jobs.unit)}{" "}
                        {jobs.unit === 1 ? "job" : "jobs"}
                      </span>
                      {projection && jobs.direction !== "steady" ? (
                        <span
                          className={
                            jobs.direction === "grow"
                              ? styles["onPlateBlueText"]
                              : undefined
                          }
                        >
                          {jobs.direction === "grow" ? "Added" : "Lost"} by{" "}
                          {years.projected}:{" "}
                          {whole(
                            Math.abs(projection.projected - projection.base),
                          )}
                        </span>
                      ) : null}
                    </p>
                  </div>
                </figure>
                <div className="flex gap-4">
                  {benchmark.employment !== null ? (
                    <FigureTile
                      position={1}
                      label="Jobs today"
                      value={whole(benchmark.employment)}
                    />
                  ) : null}
                  {benchmark.medianWage !== null ? (
                    <FigureTile
                      position={2}
                      label="Median wage"
                      value={thousands(benchmark.medianWage)}
                      note="a year"
                    />
                  ) : null}
                </div>
              </div>
            ) : null}

            <div className={row}>
              <p className="select-all py-2 text-title leading-body tracking-display text-ink">
                {kit.paragraph}
              </p>
              {projection ? (
                <div className="flex">
                  <FigureTile
                    position={3}
                    label="Openings a year"
                    value={whole(projection.annualOpenings)}
                    note={`projected, ${years.base} to ${years.projected}`}
                  />
                </div>
              ) : null}
            </div>

            {ladder ? (
              <div className={row}>
                <figure>
                  <WageLadderDiagram ladder={ladder} socCode={kit.socCode} />
                  <FigureCaption number={(figure += 1)} className="mt-4">
                    Entry to experienced wage for the {ladder.strokes.length}{" "}
                    {ladder.group} occupations the state reports, lowest median
                    first. {kit.title} in blue.
                  </FigureCaption>
                </figure>
                {benchmark.entryWage !== null &&
                benchmark.experiencedWage !== null ? (
                  <div className="flex">
                    <FigureTile
                      position={4}
                      label="Entry to experienced"
                      value={`${thousands(benchmark.entryWage)} – ${thousands(benchmark.experiencedWage)}`}
                      note="a year"
                    />
                  </div>
                ) : null}
              </div>
            ) : null}

            {kit.openings > 0 ? (
              <div className={row}>
                <figure>
                  <PostingUnitsDiagram
                    openings={kit.openings}
                    withPay={kit.postingsWithPay}
                  />
                  <FigureCaption number={(figure += 1)} className="mt-4">
                    One square for each open posting Buffalo Projects read on{" "}
                    {formatBuffaloDate(kit.asOf)}. The darker ones state their
                    pay.
                  </FigureCaption>
                </figure>
                <div className="flex gap-4">
                  <FigureTile
                    position={5}
                    label="Open postings read"
                    value={whole(kit.openings)}
                  />
                  <FigureTile
                    position={6}
                    label="State their pay"
                    value={whole(kit.postingsWithPay)}
                  />
                </div>
              </div>
            ) : null}

            <section aria-labelledby="figures" className={cn(row, "pt-10")}>
              <h2 id="figures" className={label}>
                Every figure
              </h2>
              <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.2fr)]">
                {kit.figures.map((entry) => (
                  <div
                    key={`${entry.source}:${entry.label}`}
                    className="col-span-full grid grid-cols-subgrid border-b border-line pb-3 last:border-b-0"
                  >
                    <dt className="text-ink-2">{entry.label}</dt>
                    <dd className="text-right tabular-nums text-ink">
                      {entry.value}
                    </dd>
                    <dd className="col-span-full text-control text-ink-2 sm:col-span-1">
                      {sourceName.get(entry.source)}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>

            <section aria-labelledby="sources" className={cn(row, "pt-10")}>
              <h2 id="sources" className={label}>
                Sources
              </h2>
              <ul className="space-y-5">
                {kit.sources.map((source) => (
                  <li key={source.id}>
                    <p className="select-all text-ink">{source.citation}</p>
                    <a
                      className={cn("underline underline-offset-4", muted)}
                      href={source.url}
                    >
                      Open the source
                    </a>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="limits" className={cn(row, "pt-10")}>
              <h2 id="limits" className={label}>
                Read before you cite
              </h2>
              <div className={cn("space-y-3", muted)}>
                <p>
                  State figures cover Allegany, Cattaraugus, Chautauqua, Erie
                  and Niagara counties. Posting figures cover eight Western New
                  York counties and only postings coded to this occupation, so
                  they are a floor and can miss the same work listed under
                  another title. The two are not comparable and should not be
                  divided by one another.
                </p>
                <p>
                  Posted pay is what employers wrote in their postings. Nothing
                  here is estimated.{" "}
                  <Link
                    className="underline underline-offset-4"
                    href="/methodology/jobs-and-events"
                  >
                    How the index works
                  </Link>
                  . Buffalo Projects figures are {DATA_LICENSE.short}.
                </p>
                <p>{ONET_ATTRIBUTION}</p>
              </div>
            </section>
          </div>
        </article>
      </DetailPage>
    </>
  );
}
