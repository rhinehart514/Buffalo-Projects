import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  DetailEvent,
  DetailFeed,
  DetailHead,
  DetailPage,
  DetailProperties,
  DetailProperty,
  DetailSection,
  DetailWord,
} from "@/components/patterns/Detail";
import { ButtonLink } from "@/components/ui/Button";
import {
  fundingProgramPath,
  FUNDING_PATH,
  getOpenFunding,
  listOpenFunding,
} from "@/funding/catalog";
import { FUNDING_FACT_LABELS, FUNDING_KIND_LABELS } from "@/funding/contracts";
import { fundingDueSoon, fundingWhen, sourceHost } from "@/funding/display";
import {
  BUFFALO_PROJECTS_ORGANIZATION,
  breadcrumbList,
  serializeJsonLd,
} from "@/lib/jsonLd";
import { publicPageMetadata, publicPageUrl } from "@/lib/publicPages";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

export const revalidate = 3600;
export const dynamicParams = true;

export function generateStaticParams() {
  return listOpenFunding().map((program) => ({ id: program.id }));
}

type Params = Promise<{ id: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const program = getOpenFunding((await params).id);
  if (!program) {
    return { title: "Program closed | Buffalo Projects" };
  }
  return publicPageMetadata({
    title: {
      absolute: `${program.name}, ${program.organizer.name} | Buffalo Projects`,
    },
    description: `${program.summary} Apply: ${fundingWhen(program)}.`,
    path: fundingProgramPath(program.id),
  });
}

/** Two letters for who said it: the organizer. */
function initials(name: string): string {
  return name
    .split(/\s+/u)
    .filter((word) => /^[A-Za-z0-9]/u.test(word))
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join("");
}

export default async function FundingProgramPage({
  params,
}: {
  params: Params;
}) {
  const today = todayIso();
  const program = getOpenFunding((await params).id, today);
  if (!program) {
    notFound();
  }
  const apply = program.applyUrl ?? program.sourceUrl;
  const pageUrl = publicPageUrl(fundingProgramPath(program.id));
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#page`,
        url: pageUrl,
        name: program.name,
        description: program.summary,
        dateModified: program.checkedAt,
        isBasedOn: program.sourceUrl,
        publisher: BUFFALO_PROJECTS_ORGANIZATION,
        about: {
          "@type": "Organization",
          name: program.organizer.name,
          url: program.organizer.url,
        },
      },
      breadcrumbList([
        {
          name: "Money and programs for founders",
          url: publicPageUrl(FUNDING_PATH),
        },
        { name: program.name, url: pageUrl },
      ]),
    ],
  };
  return (
    <div className="bp-system">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <DetailPage
        trail={[
          { label: "Money and programs", href: FUNDING_PATH },
          { label: program.name },
        ]}
        side={
          <DetailProperties>
            <DetailProperty label="Run by">
              <a href={program.organizer.url} target="_blank" rel="noreferrer">
                {program.organizer.name}
              </a>
            </DetailProperty>
            <DetailProperty label="Kind">
              {FUNDING_KIND_LABELS[program.kind]}
            </DetailProperty>
            <DetailProperty
              label={program.status === "deadline" ? "Apply by" : "When"}
            >
              <DetailWord
                tone={fundingDueSoon(program, today) ? "live" : undefined}
              >
                {program.status === "deadline" && program.deadline
                  ? formatBuffaloDate(program.deadline)
                  : fundingWhen(program)}
              </DetailWord>
            </DetailProperty>
            <DetailProperty label="Checked">
              {formatBuffaloDate(program.checkedAt)}
            </DetailProperty>
          </DetailProperties>
        }
      >
        <DetailHead title={program.name} lede={program.summary}>
          <ButtonLink
            className="w-fit"
            href={apply}
            target="_blank"
            rel="noreferrer"
          >
            Apply on {sourceHost(apply)}
          </ButtonLink>
        </DetailHead>
        <DetailSection
          id="facts"
          title="What their page says"
          count={program.facts.length}
        >
          <DetailFeed>
            {program.facts.map((fact) => (
              <DetailEvent
                key={`${fact.field}-${fact.quote}`}
                mark={initials(program.organizer.name)}
                line={`${FUNDING_FACT_LABELS[fact.field]}: ${fact.text}`}
                quote={`“${fact.quote}”`}
              />
            ))}
          </DetailFeed>
        </DetailSection>
        <DetailSection id="source" title="Where this comes from">
          <p>
            Every quote above is from{" "}
            <a href={program.sourceUrl} target="_blank" rel="noreferrer">
              {sourceHost(program.sourceUrl)}
            </a>
            , checked against that page on{" "}
            {formatBuffaloDate(program.checkedAt)}. {program.organizer.name}{" "}
            decides who gets in. Buffalo Projects applies for no one and takes
            no stake.
          </p>
        </DetailSection>
      </DetailPage>
    </div>
  );
}
