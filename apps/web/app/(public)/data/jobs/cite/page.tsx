import type { Metadata } from "next";

import { OccupationKit } from "./OccupationKit";

import { CITATION_KIT_PATH, OCCUPATION_PARAM } from "@/citations/kit";
import {
  citationDiagrams,
  citationKit,
  citationOccupations,
  stateOccupation,
} from "@/citations/live";
import { OccupationPicker } from "@/citations/OccupationPicker";
import { SavedOccupations } from "@/citations/SavedOccupations";
import { DetailPage } from "@/components/patterns/Detail";
import { breadcrumbList, serializeJsonLd, webPageJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata, publicPageUrl } from "@/lib/publicPages";
import { metaDescription } from "@/lib/searchSnippet";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { cn } from "@/lib/utils";
import { readBuffaloNowProjection } from "@/queries/buffaloNow";
import { STATE_REGION_COUNTIES } from "@/reports/occupationBenchmarks";
import { DATA_JOBS_PATH } from "@/reports/openJobsData";

const TITLE = "Cite Buffalo jobs: a paragraph and sources for any occupation";
const DESCRIPTION =
  "Pick an occupation and copy a current paragraph for a grant, a story or a report: state employment, wages and outlook for Western New York beside the job postings Buffalo Projects read today, each with its citation.";

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** The occupation the address names; null opens the page on the whole list. */
async function chosen(searchParams: Props["searchParams"]) {
  const [asked] = [(await searchParams)[OCCUPATION_PARAM]].flat();
  const code = asked ? stateOccupation(asked) : null;
  if (!code) {
    return null;
  }
  const kit = citationKit(code, await readBuffaloNowProjection());
  const diagrams = citationDiagrams(code);
  return kit && diagrams ? { kit, diagrams } : null;
}

/** Every occupation is this one page, so they all name it as the original. */
export async function generateMetadata({
  searchParams,
}: Props): Promise<Metadata> {
  const occupation = await chosen(searchParams);
  if (!occupation) {
    return publicPageMetadata({
      path: CITATION_KIT_PATH,
      title: { absolute: TITLE },
      description: DESCRIPTION,
    });
  }
  const { kit, diagrams } = occupation;
  // Said the way people ask an assistant: "software developer salary in Buffalo".
  const median = diagrams.benchmark.medianWage;
  const salary =
    median === null
      ? "salary"
      : `salary ($${median.toLocaleString("en-US")} median)`;
  return publicPageMetadata({
    path: CITATION_KIT_PATH,
    title: {
      absolute: `${kit.title} in Buffalo, NY: ${salary}, jobs and outlook`,
    },
    description: metaDescription(kit.paragraph),
  });
}

const row = "grid gap-4 lg:grid-cols-4 lg:gap-8";
const label = "text-title leading-snug font-medium text-ink";
const muted = "text-control text-ink-2";

export default async function Page({ searchParams }: Props) {
  const occupation = await chosen(searchParams);
  if (occupation) {
    return <OccupationKit {...occupation} />;
  }
  const occupations = citationOccupations(await readBuffaloNowProjection());
  const breadcrumbs = breadcrumbList([
    { name: "Buffalo Projects", url: PUBLIC_SITE_URL },
    { name: "Buffalo Jobs Data", url: publicPageUrl(DATA_JOBS_PATH) },
    { name: "Cite", url: publicPageUrl(CITATION_KIT_PATH) },
  ]);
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
          __html: serializeJsonLd(
            webPageJsonLd({
              url: publicPageUrl(CITATION_KIT_PATH),
              name: TITLE,
              description: DESCRIPTION,
            }),
          ),
        }}
      />
      <DetailPage
        trail={[
          { label: "Buffalo Projects", href: "/" },
          { label: "Buffalo Jobs Data", href: DATA_JOBS_PATH },
          { label: "Cite" },
        ]}
        head={{
          title: "Cite Buffalo jobs",
          lede: "Pick an occupation. Copy a paragraph for a grant, a story or a report, with the figures behind it and a citation for each source.",
          more: <p className={muted}>Free. No account needed to copy.</p>,
        }}
      >
        <article>
          <div className="space-y-4 lg:space-y-8">
            <OccupationPicker occupations={occupations} />

            <section aria-labelledby="yours" className={cn(row, "pt-10")}>
              <h2 id="yours" className={label}>
                Your occupations
              </h2>
              <div className="lg:col-span-3">
                <SavedOccupations />
              </div>
            </section>

            <section aria-labelledby="sources" className={cn(row, "pt-10")}>
              <h2 id="sources" className={label}>
                Where the figures come from
              </h2>
              <div className={cn("space-y-3 lg:col-span-3", muted)}>
                <p>
                  Employment, wages and the ten-year outlook are the New York
                  State Department of Labor’s, for its Western New York region:{" "}
                  {STATE_REGION_COUNTIES.slice(0, -1).join(", ")} and{" "}
                  {STATE_REGION_COUNTIES.at(-1)} counties. They are public data
                  and change about once a year.
                </p>
                <p>
                  Posting counts, posted pay and days listed are Buffalo
                  Projects’ own, read every day from employers’ career sites
                  across eight Western New York counties. A posting counts
                  toward an occupation only when it has been coded to it, and
                  part of the index is not coded yet, so these counts are a
                  floor.
                </p>
                <p>
                  The two cover different areas and measure different things.
                  Each figure names its source, and the two are never combined.
                </p>
              </div>
            </section>
          </div>
        </article>
      </DetailPage>
    </>
  );
}
