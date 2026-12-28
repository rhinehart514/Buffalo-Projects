import type { Metadata } from "next";

import { publicPage } from "./publicPage";

import { openKernel } from "@/capabilities/all";
import { artsAwards } from "@/capabilities/publicRecords";
import { Link } from "@/components/common/Link";
import { DetailRows, DetailSection } from "@/components/patterns/Detail";
import { IndexPage } from "@/components/patterns/IndexPage";
import { FUNDING_PATH } from "@/funding/catalog";
import { formatDollars } from "@/funding/display";
import { breadcrumbList } from "@/lib/jsonLd";
import { publicPageMetadata, publicPageUrl } from "@/lib/publicPages";
import type { ArtsAward } from "@/publicRecords/arts";
import {
  asked,
  type PageSearchParams,
  RecordNotes,
  RecordRow,
  RecordSources,
  sourceAge,
} from "@/publicRecords/RecordRows";
import { RecordSearch } from "@/publicRecords/RecordSearch";
import { WNY_COUNTIES } from "@/publicRecords/sources";

const TITLE = "Who has won state arts money in WNY";
const DESCRIPTION =
  "Every grant the New York State Council on the Arts has made in Western New York since 2003: who was paid, for what, and how much. Search by organization, town or kind of work.";
const ROWS = 50;
const MOST_ASKED = 200;

interface PageProps {
  searchParams: Promise<PageSearchParams>;
}

function questionOf(params: PageSearchParams) {
  return {
    query: asked(params, "query", MOST_ASKED),
    county: asked(params, "county", 40),
  };
}

export async function generateMetadata({
  searchParams,
}: PageProps): Promise<Metadata> {
  const { query, county } = questionOf(await searchParams);
  const metadata = publicPageMetadata({
    title: TITLE,
    description: DESCRIPTION,
    path: publicPage.path,
  });
  // Only the blank page is one to find in a search engine.
  return query || county
    ? { ...metadata, robots: { index: false, follow: true } }
    : metadata;
}

/** A county as someone types it: "erie", "Erie County". */
function countyNamed(typed: string | undefined) {
  const name = typed?.toLowerCase().replace(/\s+county$/u, "");
  return WNY_COUNTIES.find((county) => county.toLowerCase() === name);
}

function awardSaid(award: ArtsAward): string {
  return [
    award.project,
    award.forAnArtist ? "For one artist's project" : null,
    `${award.program}, ${award.category}`,
    [award.city, `${award.county} County`].filter(Boolean).join(", "),
  ]
    .filter(Boolean)
    .join(" · ");
}

export default async function ArtsAwardsPage({ searchParams }: PageProps) {
  const typed = questionOf(await searchParams);
  const county = countyNamed(typed.county);
  // A town typed as a county still finds its grants. Together they can be
  // longer than one question may be.
  const query =
    [typed.query, county ? null : typed.county]
      .filter(Boolean)
      .join(" ")
      .slice(0, MOST_ASKED) || undefined;
  const {
    output: { coverage, awards, total, totalUsd },
  } = await openKernel().call(artsAwards, { query, county, limit: ROWS });
  const { source, years } = coverage;
  return (
    <IndexPage
      crumbs={[
        { label: "Buffalo Projects", href: "/" },
        { label: "Funding", href: FUNDING_PATH },
      ]}
      title={TITLE}
      summary={
        <>
          Past grants from the state arts council, newest first. For money you
          can apply to now, see <Link href={FUNDING_PATH}>Funding</Link>.
        </>
      }
      stamp={
        source.checkedAt
          ? {
              from: "the New York State Council on the Arts",
              checkedAt: source.checkedAt,
              ask: true,
            }
          : null
      }
      structuredData={{
        "@context": "https://schema.org",
        ...breadcrumbList([
          { name: "Buffalo Projects", url: publicPageUrl("/") },
          { name: "Funding", url: publicPageUrl(FUNDING_PATH) },
          { name: TITLE, url: publicPageUrl(publicPage.path) },
        ]),
      }}
      more={
        <RecordNotes id="about-title" title="What this list is">
          <p>
            The council pays most artists through an organization, so a grant
            shows who was paid and where they are, not where the artist lives.
            We leave out artists&rsquo; names. Past grants say nothing about who
            will get the next one.
          </p>
          <RecordSources sources={[{ ...source, said: sourceAge(source) }]} />
        </RecordNotes>
      }
    >
      <RecordSearch
        action={publicPage.path}
        label="Search past arts grants"
        submit="Search"
        fields={[
          {
            name: "query",
            label: "Organization or kind of work",
            placeholder: "Dance",
            maxLength: 200,
            value: typed.query,
          },
          {
            name: "county",
            label: "Town or county",
            placeholder: "Chautauqua",
            maxLength: 40,
            value: typed.county,
          },
        ]}
      />
      {source.ok ? (
        <DetailSection
          id="awards-title"
          title={years ? `Grants, ${years.from} to ${years.to}` : "Grants"}
          count={total}
          aside={total ? `${formatDollars(totalUsd)} in all` : null}
        >
          {awards.length ? (
            <DetailRows>
              {awards.map((award, index) => (
                <RecordRow
                  key={`${award.recordUrl} ${index}`}
                  url={award.recordUrl}
                  title={award.grantee}
                  meta={
                    <>
                      <span>{formatDollars(award.amountUsd)}</span>
                      <span>{award.year}</span>
                    </>
                  }
                >
                  {awardSaid(award)}
                </RecordRow>
              ))}
            </DetailRows>
          ) : null}
          {total === 0 || total > awards.length ? (
            <RecordNotes>
              <p>
                {total === 0
                  ? "No grant matched. Try fewer words, a town or a county."
                  : `These are the newest ${awards.length}. Search to narrow the rest.`}
              </p>
            </RecordNotes>
          ) : null}
        </DetailSection>
      ) : (
        <RecordNotes id="awards-title" title="Grants">
          <p>{coverage.note}</p>
        </RecordNotes>
      )}
    </IndexPage>
  );
}
