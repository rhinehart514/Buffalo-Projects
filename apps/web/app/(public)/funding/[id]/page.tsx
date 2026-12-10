import type { Metadata } from "next";
import { notFound } from "next/navigation";

import styles from "../Funding.module.css";
import { FundingActions } from "../FundingActions";

import { Link } from "@/components/common/Link";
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
import type { PageFigure } from "@/components/patterns/PageHead";
import { DeadlineTile } from "@/components/ui/DeadlineTile";
import {
  fundingProgramPath,
  FUNDING_PATH,
  getOpenFunding,
  listOpenFunding,
} from "@/funding/catalog";
import { FUNDING_FACT_LABELS, FUNDING_KIND_LABELS } from "@/funding/contracts";
import type { FundingProgram } from "@/funding/contracts";
import {
  fundingActionProps,
  fundingAmount,
  fundingDaysLeft,
  fundingDueSoon,
  fundingEligibilityQuotes,
  fundingPlace,
  fundingTown,
  fundingWhen,
  sourceHost,
} from "@/funding/display";
import { organizerPage } from "@/funding/organizers";
import {
  BUFFALO_PROJECTS_ORGANIZATION,
  breadcrumbList,
  serializeJsonLd,
} from "@/lib/jsonLd";
import { publicPageMetadata, publicPageUrl } from "@/lib/publicPages";
import { organizationEntityId } from "@/organizations/search";
import { landmarkPhoto, placePhoto, type PlacePhoto } from "@/places/photos";
import { PlaceBand } from "@/places/PlaceBand";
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

/**
 * The program's own place: Rochester's river when its location fact puts it
 * in Rochester, else its town's photo; none when its page names no town.
 */
function coverPhoto(program: FundingProgram): PlacePhoto | null {
  const town = fundingTown(program);
  if (!town) {
    return null;
  }
  return town.slug === "rochester"
    ? landmarkPhoto("rochester")
    : placePhoto(town.slug);
}

/** Up to three of what its page states: the amount, the date, where. */
function programFigures(program: FundingProgram): PageFigure[] {
  const amount = fundingAmount(program);
  const place = fundingPlace(program);
  return [
    ...(amount ? [{ value: amount, label: "stated award" }] : []),
    program.status === "deadline" && program.deadline
      ? {
          value: formatBuffaloDate(program.deadline, {
            month: "short",
            year: undefined,
          }),
          label: "apply by",
        }
      : { value: fundingWhen(program), label: "when" },
    ...(place ? [{ value: place, label: "where" }] : []),
  ];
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
  const pageUrl = publicPageUrl(fundingProgramPath(program.id));
  const organization = await organizerPage(program);
  const daysLeft = fundingDaysLeft(program, today);
  const cover = coverPhoto(program);
  const inTheirWords = fundingEligibilityQuotes(program);
  const quoted = new Set(inTheirWords);
  const otherFacts = program.facts.filter((fact) => !quoted.has(fact.quote));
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
          "@id": organization
            ? organizationEntityId(organization.slug)
            : undefined,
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
        cover={
          cover ? <PlaceBand photo={cover} tone="color" size="cover" /> : null
        }
        trail={[
          { label: "Money and programs", href: FUNDING_PATH },
          { label: program.name },
        ]}
        side={
          <DetailProperties>
            <DetailProperty label="Run by">
              {organization ? (
                <>
                  <Link href={organization.href}>{program.organizer.name}</Link>{" "}
                  ·{" "}
                  <a
                    href={program.organizer.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {sourceHost(program.organizer.url)}{" "}
                    <span aria-hidden="true">↗</span>
                  </a>
                </>
              ) : (
                <a
                  href={program.organizer.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {program.organizer.name}
                </a>
              )}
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
        <DetailHead
          title={program.name}
          lede={program.summary}
          figures={programFigures(program)}
        >
          {daysLeft === null ? null : (
            <DeadlineTile
              className={styles["programDeadline"]}
              days={daysLeft}
              title={`apply by ${formatBuffaloDate(program.deadline ?? "", { month: "short", day: "numeric", year: undefined })}`}
              detail={`On ${sourceHost(program.applyUrl ?? program.sourceUrl)}`}
            />
          )}
          <FundingActions {...fundingActionProps(program)} />
          <p className={styles["sourceLine"]}>
            From{" "}
            <a href={program.sourceUrl} target="_blank" rel="noreferrer">
              {sourceHost(program.sourceUrl)}
            </a>{" "}
            · checked {formatBuffaloDate(program.checkedAt)}
          </p>
        </DetailHead>
        {inTheirWords.length ? (
          <DetailSection
            id="who"
            title="Who it’s for, in their words"
            count={inTheirWords.length}
          >
            <ul className={styles["quotes"]}>
              {inTheirWords.map((quote) => (
                <li key={quote}>
                  <blockquote cite={program.sourceUrl}>
                    &ldquo;{quote}&rdquo;
                  </blockquote>
                </li>
              ))}
            </ul>
          </DetailSection>
        ) : null}
        {otherFacts.length ? (
          <DetailSection
            id="facts"
            title="What their page says"
            count={otherFacts.length}
          >
            <DetailFeed>
              {otherFacts.map((fact) => (
                <DetailEvent
                  key={`${fact.field}-${fact.quote}`}
                  mark={initials(program.organizer.name)}
                  line={`${FUNDING_FACT_LABELS[fact.field]}: ${fact.text}`}
                  quote={`“${fact.quote}”`}
                />
              ))}
            </DetailFeed>
          </DetailSection>
        ) : null}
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
