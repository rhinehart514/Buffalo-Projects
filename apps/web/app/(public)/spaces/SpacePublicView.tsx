import Link from "next/link";
import type { ReactNode } from "react";

import styles from "./SpaceRecord.module.css";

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
import type { PublishedEventRead } from "@/composition/publicReads";
import type { PublicSpaceProjection } from "@/spaces/projections";

export interface SpaceOperatorLink {
  readonly id: string;
  readonly name: string;
  readonly href: string | null;
}

export interface SpaceRecordConnections {
  readonly events: readonly PublishedEventRead[];
  readonly operators: readonly SpaceOperatorLink[];
}

function requestLabel(value: PublicSpaceProjection["cohortRequests"]): string {
  if (value === "open") {
    return "Requests open";
  }
  if (value === "invited") {
    return "By invitation";
  }
  return "Requests closed";
}

function placeLabel(space: PublicSpaceProjection): string {
  if (space.place.address?.startsWith(space.place.label)) {
    return space.place.address;
  }
  return space.place.address
    ? `${space.place.label}, ${space.place.address}`
    : space.place.label;
}

function eventDate(event: PublishedEventRead): string {
  return event.upcomingDate ?? event.dateOrCadence;
}

function eventSourceLabel(event: PublishedEventRead): string {
  return event.host;
}

function operatorContent(operator: SpaceOperatorLink): ReactNode {
  return operator.href ? (
    <Link className={styles["operatorName"]} href={operator.href}>
      {operator.name}
    </Link>
  ) : (
    <span className={styles["operatorName"]}>{operator.name}</span>
  );
}

/** Public renderer for an operator-approved Space. */
export function SpacePublicView({
  space,
  connections,
  preview = false,
}: {
  readonly space: PublicSpaceProjection;
  readonly connections: SpaceRecordConnections;
  readonly preview?: boolean;
}) {
  const description =
    space.authoredDescription ??
    "An operator-approved Space connected to local activity.";

  return (
    <DetailPage
      trail={[
        { label: "Spaces", href: "/spaces" },
        { label: space.displayName },
      ]}
      actions={
        space.links.request ? (
          <ButtonLink size="sm" render={<Link href={space.links.request} />}>
            Ask to use this Space
          </ButtonLink>
        ) : null
      }
      side={
        <DetailProperties title="Plan your visit">
          <DetailProperty label="Place">{placeLabel(space)}</DetailProperty>
          <DetailProperty label="Operator">
            <ul className={styles["inlineList"]}>
              {connections.operators.map((operator) => (
                <li key={operator.id}>{operatorContent(operator)}</li>
              ))}
            </ul>
          </DetailProperty>
          <DetailProperty label="Access">
            {space.publicAccessSummary ??
              "Ask the operator for current access details."}
          </DetailProperty>
          <DetailProperty label="Requests">
            {requestLabel(space.cohortRequests)}
          </DetailProperty>
          {space.publicAvailability ? (
            <DetailProperty label="Availability">
              {space.publicAvailability.summary}
              {space.publicAvailability.timezone
                ? ` Times are shown in ${space.publicAvailability.timezone}.`
                : ""}
            </DetailProperty>
          ) : null}
          {space.canonicalWebsite ? (
            <DetailProperty label="Operator site">
              <a href={space.canonicalWebsite} rel="noreferrer" target="_blank">
                Visit the operator ↗
              </a>
            </DetailProperty>
          ) : null}
        </DetailProperties>
      }
    >
      <DetailHead title={space.displayName} lede={description}>
        <p className={styles["eyebrow"]}>
          {space.lifecycle === "active"
            ? "Active Space"
            : `${space.lifecycle} Space`}
        </p>
        <p className={styles["sectionIntro"]}>
          {space.cohortRequests === "open"
            ? "The operator takes group requests. Contact them with your group’s work, size, and intended dates."
            : space.cohortRequests === "invited"
              ? "The operator accepts group requests by invitation. Contact them before planning a group visit."
              : "Group requests are closed. Check the operator’s site for other ways to take part."}
        </p>
      </DetailHead>

      <DetailSection
        id="space-capabilities"
        title="What you can do here"
        count={space.publicCapabilities.length || undefined}
      >
        {space.publicCapabilities.length > 0 ? (
          <DetailRows>
            {space.publicCapabilities.map((capability) => (
              <DetailRow key={capability.id} title={capability.name}>
                <p className={styles["sectionIntro"]}>
                  {capability.description}
                </p>
              </DetailRow>
            ))}
          </DetailRows>
        ) : (
          <p className={styles["empty"]}>
            No capabilities are published for this Space yet.
          </p>
        )}
      </DetailSection>

      {!preview ? (
        <DetailSection
          id="space-activity"
          title="Events here"
          count={connections.events.length || undefined}
          aside={<Link href="/events">All events</Link>}
        >
          {connections.events.length > 0 ? (
            <DetailRows>
              {connections.events.map((event) => (
                <DetailRow
                  key={event.id}
                  title={event.name}
                  href={event.detailPath}
                  meta={`${eventDate(event)} · ${eventSourceLabel(event)}`}
                />
              ))}
            </DetailRows>
          ) : (
            <p className={styles["empty"]}>
              No current Events are linked to this Place. Browse the full
              calendar for source-backed activity across Buffalo.
            </p>
          )}
        </DetailSection>
      ) : null}

      <details className={styles["recordDetails"]}>
        <summary>About this Space record</summary>
        <p className={styles["sectionIntro"]}>
          The operator controls access, rules, availability, and participation.
          This page reflects their {preview ? "saved" : "published"}{" "}
          information. Confirm current details with the operator before
          visiting.
        </p>
        {space.links.correction ? (
          <a className={styles["textLink"]} href={space.links.correction}>
            Suggest a correction
          </a>
        ) : null}
      </details>
    </DetailPage>
  );
}
