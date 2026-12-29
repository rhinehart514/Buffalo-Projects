import type { Metadata } from "next";
import { notFound } from "next/navigation";

import styles from "../Funding.module.css";
import { ApplyWithAI } from "../FundingActions";

import { Link } from "@/components/common/Link";
import { SendLink } from "@/components/common/SendLink";
import {
  DetailPage,
  DetailProperties,
  DetailProperty,
  DetailSection,
  DetailWord,
} from "@/components/patterns/Detail";
import type { PageFigure } from "@/components/patterns/PageHead";
import { RecordActions } from "@/components/patterns/RecordActions";
import { ButtonLink } from "@/components/ui/Button";
import { DeadlineTile } from "@/components/ui/DeadlineTile";
import {
  fundingProgramPath,
  FUNDING_PATH,
  getOpenFunding,
  listOpenFunding,
} from "@/funding/catalog";
import { FUNDING_KIND_LABELS } from "@/funding/contracts";
import type { FundingProgram } from "@/funding/contracts";
import {
  fundingActionProps,
  fundingAmount,
  fundingDaysLeft,
  fundingEligibilityQuotes,
  fundingPlace,
  fundingTown,
  fundingWhen,
} from "@/funding/display";
import { organizerPage } from "@/funding/organizers";
import { displayHost } from "@/lib/displayHost";
import {
  BUFFALO_PROJECTS_ORGANIZATION,
  breadcrumbList,
  serializeJsonLd,
} from "@/lib/jsonLd";
import { publicPageMetadata, publicPageUrl } from "@/lib/publicPages";
import { listPublicOrganizationProjections } from "@/organizations/capabilities";
import { landmarkPhoto, placePhoto, type PlacePhoto } from "@/places/photos";
import { PlaceBand } from "@/places/PlaceBand";
import { AddToProject } from "@/profile/projects/AddToProject";
import { organizationEntityId } from "@/publicData/organizationPage";
import { SaveButton } from "@/saved/SaveButton";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

export const revalidate = 3600;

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
      // A program named for who runs it (Luminate) says the name once.
      absolute: `${
        program.name === program.organizer.name
          ? program.name
          : `${program.name}, ${program.organizer.name}`
      } | Buffalo Projects`,
    },
    description: `${program.summary} Apply: ${fundingWhen(program)}.`,
    path: fundingProgramPath(program.id),
  });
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

/**
 * What its page states, beside the name: the amount and where. When to
 * apply is said once, in the Deadline line of the side (or the tile under
 * the name, which counts a dated one down).
 */
function programFigures(program: FundingProgram): PageFigure[] {
  const amount = fundingAmount(program);
  const place = fundingPlace(program);
  return [
    ...(amount ? [{ value: amount, label: "Stated award" }] : []),
    ...(place ? [{ value: place, label: "Where" }] : []),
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
  const organization = await organizerPage(
    program,
    listPublicOrganizationProjections,
  );
  const daysLeft = fundingDaysLeft(program, today);
  const cover = coverPhoto(program);
  const path = fundingProgramPath(program.id);
  const { applyUrl, applyHost, calendarHref, calendarLabel, agentPrompt } =
    fundingActionProps(program);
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
          name: "Funding for builders in Buffalo and WNY",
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
        cover={cover ? <PlaceBand photo={cover} /> : null}
        trail={[
          { label: "Funding", href: FUNDING_PATH },
          { label: program.name },
        ]}
        sideFirst
        side={
          <>
            <RecordActions
              primary={
                <ButtonLink href={applyUrl} target="_blank" rel="noreferrer">
                  Apply
                </ButtonLink>
              }
              note={`Opens ${applyHost}`}
              save={<SaveButton path={path} title={program.name} />}
              send={
                <SendLink
                  kind="funding"
                  path={path}
                  title={program.name}
                  label="Send"
                />
              }
              project={<AddToProject path={path} />}
            >
              <ApplyWithAI prompt={agentPrompt} />
              {calendarHref ? (
                <ButtonLink variant="ghost" href={calendarHref} download>
                  {calendarLabel}
                </ButtonLink>
              ) : null}
            </RecordActions>
            <DetailProperties>
              <DetailProperty label="Run by">
                {organization ? (
                  <>
                    <Link href={organization.href}>
                      {program.organizer.name}
                    </Link>{" "}
                    ·{" "}
                    <a
                      href={program.organizer.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {displayHost(program.organizer.url)}{" "}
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
              {program.status === "deadline" ? null : (
                <DetailProperty label="Deadline">
                  <DetailWord>{fundingWhen(program)}</DetailWord>
                </DetailProperty>
              )}
            </DetailProperties>
          </>
        }
        head={{
          title: program.name,
          lede: program.summary,
          figures: programFigures(program),
          more: (
            <>
              {daysLeft === null ? null : (
                <DeadlineTile
                  className={styles["programDeadline"]}
                  days={daysLeft}
                  title={`apply by ${fundingWhen(program)}`}
                  detail={`On ${displayHost(program.applyUrl ?? program.sourceUrl)}`}
                />
              )}
              <p className={styles["sourceLine"]}>
                From{" "}
                <a href={program.sourceUrl} target="_blank" rel="noreferrer">
                  {displayHost(program.sourceUrl)}
                </a>{" "}
                · checked {formatBuffaloDate(program.checkedAt)}
              </p>
            </>
          ),
        }}
      >
        {inTheirWords.length ? (
          <DetailSection id="who" title="Who it’s for, in their words">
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
          <DetailSection id="facts" title="What their page says">
            <ul className={styles["quotes"]}>
              {otherFacts.map((fact) => (
                <li key={`${fact.field}-${fact.quote}`}>
                  <blockquote cite={program.sourceUrl}>
                    &ldquo;{fact.quote}&rdquo;
                  </blockquote>
                </li>
              ))}
            </ul>
          </DetailSection>
        ) : null}
        <DetailSection id="source" title="Where this comes from">
          <p className={styles["sourceNote"]}>
            Every quote above is from{" "}
            <a href={program.sourceUrl} target="_blank" rel="noreferrer">
              {displayHost(program.sourceUrl)}
            </a>
            . {program.organizer.name} decides who gets in. Buffalo Projects
            applies for no one and takes no stake.
          </p>
        </DetailSection>
      </DetailPage>
    </div>
  );
}
