import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { cache } from "react";

import { loadSpaceRecordConnections } from "../spaceConnections";
import { SpacePublicView } from "../SpacePublicView";
import styles from "../SpaceRecord.module.css";

import {
  DetailHead,
  DetailPage,
  DetailProperties,
  DetailProperty,
  DetailRow,
  DetailRows,
  DetailSection,
} from "@/components/patterns/Detail";
import { ButtonLink } from "@/components/ui/Button";
import { readPublishedBuffalo } from "@/composition/publicReads";
import {
  resolveEvidenceBackedSpacePlace,
  resolvePublicSpaceProjection,
} from "@/composition/publicSpaces";
import { OPEN_COHORT_INTEREST } from "@/incubator/openCohort";
import { publicPageMetadata, PUBLIC_SITE_URL } from "@/lib/publicPages";
import { LEGACY_469_SPACE_RECORD } from "@/spaces/publicIndex";
import { todayIso } from "@/time/buffaloDate";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const SITE_URL = PUBLIC_SITE_URL;
const OPERATOR_SITE = OPEN_COHORT_INTEREST.operatorSite;
const SPACE_SLUG = "469-franklin";
const DRAFT_DESCRIPTION =
  "Buffalo Projects is planning in-person cohorts at 469 Franklin: startup people and business leaders. Spaces is in beta.";

const DRAFT_SPACE_NAME = "469 Franklin";

// One read per request serves both the metadata and the page body.
const loadSpace = cache(() => resolvePublicSpaceProjection(SPACE_SLUG));

export async function generateMetadata(): Promise<Metadata> {
  const published = await loadSpace();
  if (published) {
    const title = `${published.displayName} | Buffalo Projects`;
    return publicPageMetadata({
      title: { absolute: title },
      description:
        published.authoredDescription ??
        "An operator-approved Space connected to local activity.",
      alternates: { canonical: `${SITE_URL}/spaces/${published.slug}` },
      robots: { index: true, follow: true },
    });
  }
  return publicPageMetadata({
    title: { absolute: "469 Franklin Space" },
    description: DRAFT_DESCRIPTION,
    alternates: { canonical: `${SITE_URL}/spaces/${SPACE_SLUG}` },
    robots: { index: false, follow: false },
  });
}

function fallbackEvents(placeId: string) {
  return readPublishedBuffalo(todayIso()).events.filter(
    (event) => event.placeId === placeId,
  );
}

function draftPage() {
  const place = resolveEvidenceBackedSpacePlace(
    LEGACY_469_SPACE_RECORD.placeId,
  );
  const events = place ? fallbackEvents(place.id) : [];
  return (
    <DetailPage
      trail={[{ label: "Spaces", href: "/spaces" }, { label: "469 Franklin" }]}
      actions={
        <>
          <ButtonLink
            size="sm"
            variant="ghost"
            render={<a href={OPERATOR_SITE} target="_blank" rel="noreferrer" />}
          >
            Visit 469 Franklin ↗
          </ButtonLink>
          <ButtonLink size="sm" render={<Link href="/cohorts/interest" />}>
            Cohort interest
          </ButtonLink>
        </>
      }
      side={
        <DetailProperties title="At this address">
          <DetailProperty label="Place">
            {place?.address ?? OPEN_COHORT_INTEREST.place}
          </DetailProperty>
          <DetailProperty label="Operator">
            {OPEN_COHORT_INTEREST.place}
          </DetailProperty>
          <DetailProperty label="Record">
            Planned Buffalo Projects cohorts · In person
          </DetailProperty>
          <DetailProperty label="Operator site">
            <a href={OPERATOR_SITE} target="_blank" rel="noreferrer">
              469franklin.com ↗
            </a>
          </DetailProperty>
        </DetailProperties>
      }
    >
      <DetailHead
        title={DRAFT_SPACE_NAME}
        lede="Buffalo Projects is planning in-person cohorts here: startup people and business leaders. Bring a bottleneck. No selling."
      >
        <p className={styles["eyebrow"]}>Spaces · Beta</p>
      </DetailHead>
      <figure className={styles["franklinImage"]}>
        <Image
          src="/places/469-franklin/building.webp"
          alt="Illustration of the building at 469 Franklin"
          width={1672}
          height={941}
          priority
          sizes="(max-width: 768px) 100vw, 60vw"
        />
        <figcaption>469 Franklin · Allentown, Buffalo</figcaption>
      </figure>

      <DetailSection
        id="franklin-operator"
        title="Visit the operator's website"
      >
        <p className={styles["sectionIntro"]}>
          469 Franklin controls what happens in the building. Its operator will
          publish what the Space offers and how to participate. Check the
          operator’s website for current activities and ways to participate.
        </p>
        <a
          className={styles["textLink"]}
          href={OPERATOR_SITE}
          target="_blank"
          rel="noreferrer"
        >
          Open the 469 Franklin site ↗
        </a>
      </DetailSection>

      <DetailSection id="franklin-interest" title="Cohort interest">
        <p className={styles["sectionIntro"]}>
          Buffalo Projects is planning in-person cohorts here, for startup
          people and business leaders. Bring a bottleneck. No selling.
        </p>
        <Link className={styles["textLink"]} href="/cohorts/interest">
          Register interest
        </Link>
      </DetailSection>

      <DetailSection
        id="franklin-connections"
        title="Events at this address"
        count={events.length || undefined}
        aside={<Link href="/events">Browse all Events</Link>}
      >
        {events.length > 0 ? (
          <DetailRows>
            {events.map((event) => (
              <DetailRow
                key={event.id}
                title={event.name}
                href={event.detailPath}
                meta={`${event.upcomingDate ?? event.dateOrCadence} · ${event.host}`}
              />
            ))}
          </DetailRows>
        ) : (
          <p className={styles["sectionIntro"]}>
            No current Event is linked to this Place. Browse source-backed
            activity across Buffalo.
          </p>
        )}
      </DetailSection>

      <p className={styles["sectionIntro"]}>
        469 Franklin is the initial flagship Space for Buffalo Projects. The
        operator retains authority over access, capabilities, and participation.
        Spaces is in beta.{" "}
        <Link className={styles["textLink"]} href="/spaces">
          All Spaces
        </Link>
      </p>
    </DetailPage>
  );
}

export default async function FranklinSpacePage() {
  const published = await loadSpace();
  if (published) {
    const connections = await loadSpaceRecordConnections(published);
    return <SpacePublicView space={published} connections={connections} />;
  }

  return draftPage();
}
