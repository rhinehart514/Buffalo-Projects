import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { openKernel } from "@/capabilities/all";
import { businessFilings } from "@/capabilities/publicRecords";
import { DetailRows, DetailSection } from "@/components/patterns/Detail";
import { IndexPage } from "@/components/patterns/IndexPage";
import { CannotCall } from "@/kernel/contract";
import { breadcrumbList } from "@/lib/jsonLd";
import { publicPageMetadata, publicPageUrl } from "@/lib/publicPages";
import {
  type Filing,
  FILING_KINDS,
  type FilingKind,
  FILINGS_PATH,
  namedPublicRecordsOpen,
} from "@/publicRecords/filings";
import {
  asked,
  type PageSearchParams,
  recordDay,
  RecordNotes,
  RecordRow,
  RecordSources,
} from "@/publicRecords/RecordRows";
import { RecordSearch } from "@/publicRecords/RecordSearch";

const TITLE = "Who applied for a liquor license in WNY";
const DESCRIPTION =
  "Businesses in Western New York that applied for a liquor license, and projects development agencies approved, by town, each with its date and a link to the state's record.";
const ROWS = 50;

const SECTIONS: Record<FilingKind, string> = {
  liquor_license: "Applied for a liquor license",
  agency_project: "Projects approved by development agencies",
};

interface PageProps {
  searchParams: Promise<PageSearchParams>;
}

function questionOf(params: PageSearchParams) {
  return {
    near: asked(params, "near", 80),
    query: asked(params, "query", 120),
  };
}

export async function generateMetadata({
  searchParams,
}: PageProps): Promise<Metadata> {
  const { near, query } = questionOf(await searchParams);
  if (!namedPublicRecordsOpen()) {
    notFound();
  }
  const metadata = publicPageMetadata({
    title: TITLE,
    description: DESCRIPTION,
    path: FILINGS_PATH,
  });
  // Only the blank page is one to find in a search engine.
  return near || query
    ? { ...metadata, robots: { index: false, follow: true } }
    : metadata;
}

function filingSaid(filing: Filing): string {
  return [
    filing.kind === "agency_project" ? filing.record : null,
    filing.about,
    [filing.address, filing.town, filing.zip].filter(Boolean).join(", ") ||
      `${filing.county} County`,
    filing.otherNames.length ? `Also: ${filing.otherNames.join(", ")}` : null,
    filing.status ? `Status when read: ${filing.status}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Each kind's newest. Not found while the gate is off or there is no copy. */
async function filingsOf(question: ReturnType<typeof questionOf>) {
  const kernel = openKernel();
  try {
    return await Promise.all(
      FILING_KINDS.map(async (kind) => ({
        kind,
        ...(
          await kernel.call(businessFilings, { ...question, kind, limit: ROWS })
        ).output,
      })),
    );
  } catch (error) {
    if (error instanceof CannotCall) {
      notFound();
    }
    throw error;
  }
}

/** The records behind the counts, by name. Not found until its gate opens. */
export default async function FilingsPage({ searchParams }: PageProps) {
  const question = questionOf(await searchParams);
  const sections = await filingsOf(question);
  const [first] = sections;
  if (!first) {
    notFound();
  }
  return (
    <IndexPage
      crumbs={[{ label: "Buffalo Projects", href: "/" }]}
      title={TITLE}
      summary="Businesses in Western New York with a pending application, and projects development agencies approved, newest first."
      stamp={{
        from: "New York State’s open data",
        checkedAt: first.coverage.sources[0]?.readAt ?? null,
        ask: true,
      }}
      structuredData={{
        "@context": "https://schema.org",
        ...breadcrumbList([
          { name: "Buffalo Projects", url: publicPageUrl("/") },
          { name: TITLE, url: publicPageUrl(FILINGS_PATH) },
        ]),
      }}
      more={
        <RecordNotes id="about-title" title="What these records are">
          <p>{first.coverage.note}</p>
          <RecordSources
            sources={sections.flatMap(({ coverage }) =>
              coverage.sources.map((source) => ({
                ...source,
                said: source.note,
              })),
            )}
          />
        </RecordNotes>
      }
    >
      <RecordSearch
        action={FILINGS_PATH}
        label="Search applications and projects"
        submit="Search"
        fields={[
          {
            name: "near",
            label: "Town, ZIP code or county",
            placeholder: "Lockport",
            maxLength: 80,
            value: question.near,
          },
          {
            name: "query",
            label: "Name or type",
            placeholder: "Restaurant",
            maxLength: 120,
            value: question.query,
          },
        ]}
      />
      {sections.map(({ kind, coverage, filings, message, ...counted }) => (
        <DetailSection
          key={kind}
          id={`${kind}-title`}
          title={SECTIONS[kind]}
          count={counted.total}
          aside={
            counted.total > filings.length
              ? `Newest ${filings.length} shown`
              : null
          }
        >
          <RecordNotes>
            <p>
              {[
                coverage.sources[0]?.note,
                question.near || !filings.length ? message : null,
                counted.namesWithheld
                  ? `${counted.namesWithheld} more are left out because the name on them may be a person's.`
                  : null,
              ]
                .filter(Boolean)
                .join(" ")}
            </p>
          </RecordNotes>
          {filings.length ? (
            <DetailRows>
              {filings.map((filing) => (
                <RecordRow
                  key={filing.recordUrl}
                  url={filing.recordUrl}
                  title={filing.name}
                  meta={
                    filing.date
                      ? `${kind === "liquor_license" ? "Applied" : "Approved"} ${recordDay(filing.date)}`
                      : null
                  }
                >
                  {filingSaid(filing)}
                </RecordRow>
              ))}
            </DetailRows>
          ) : null}
        </DetailSection>
      ))}
    </IndexPage>
  );
}
