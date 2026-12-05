import type { Metadata } from "next";
import Image from "next/image";
import { cache } from "react";

import { loadSpaceRecordConnections } from "../spaceConnections";
import { SpacePublicView } from "../SpacePublicView";
import styles from "../SpaceRecord.module.css";

import { Link } from "@/components/common/Link";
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
      side={
        <>
          <nav className={styles["actions"]} aria-label="469 Franklin links">
            <ButtonLink href={OPERATOR_SITE} rel="noreferrer" target="_blank">
              Visit 469 Franklin ↗
            </ButtonLink>
            <ButtonLink
              variant="secondary"
              render={<Link href="/cohorts/interest" />}
            >
              Cohort interest
            </ButtonLink>
          </nav>
          <DetailProperties>
            <DetailProperty label="Address">
              {place?.address ?? OPEN_COHORT_INTEREST.place}
            </DetailProperty>
            <DetailProperty label="Run by">
              {OPEN_COHORT_INTEREST.place}
            </DetailProperty>
            <DetailProperty label="Plans">
              Planned Buffalo Projects cohorts · In person
            </DetailProperty>
          </DetailProperties>
        </>
      }
    >
      <p className={styles["status"]}>Spaces · Beta</p>
      <DetailHead
        title={DRAFT_SPACE_NAME}
        lede="Buffalo Projects is planning in-person cohorts here: startup people and business leaders. Bring a bottleneck. No selling."
      >
        <p className={styles["preparationStatus"]}>
          Planned Buffalo Projects cohorts · In person
        </p>
      </DetailHead>
      <figure className={styles["franklinImage"]}>
        <Image
          src="/places/469-franklin/building.webp"
          alt="Illustration of the building at 469 Franklin"
          width={1672}
          height={941}
          priority
          sizes="(max-width: 1024px) 100vw, 820px"
        />
        <figcaption>469 Franklin · Allentown, Buffalo</figcaption>
      </figure>

      <DetailSection id="franklin-place" title="Who runs it">
        <p className={styles["sectionIntro"]}>
          469 Franklin is independently operated, and its operator controls what
          happens in the building. Check their website for current access,
          activities and ways to take part. Equipment and availability will
          appear here when the operator publishes them.
        </p>
      </DetailSection>

      <DetailSection id="franklin-events" title="Events at this address">
        <p className={styles["sectionIntro"]}>
          Want a seat in a cohort here? Use the cohort interest form.
        </p>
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
            No current Event is linked to this address. Browse source-backed
            activity across Buffalo.
          </p>
        )}
        <Link className={styles["textLink"]} href="/events">
          Browse all Events
        </Link>
      </DetailSection>

      <footer className={styles["footer"]}>
        <p>
          The operator runs 469 Franklin and decides access, equipment and
          participation.
        </p>
      </footer>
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
