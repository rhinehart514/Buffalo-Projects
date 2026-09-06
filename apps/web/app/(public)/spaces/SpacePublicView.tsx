import Link from "next/link";
import type { ReactNode } from "react";

import styles from "./SpaceRecord.module.css";

import {
  readPublishedBuffalo,
  type PublishedEventRead,
} from "@/composition/publicReads";
import { findComposedOrganization } from "@/composition/runtime";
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

export async function loadSpaceRecordConnections(
  space: PublicSpaceProjection,
): Promise<SpaceRecordConnections> {
  const today = new Date().toISOString().slice(0, 10);
  const events = readPublishedBuffalo(today).events.filter(
    (event) => event.placeId === space.placeId,
  );
  const operators = await Promise.all(
    space.operatorOrganizations.map(async (operator) => {
      const composed = await findComposedOrganization(operator.id).catch(
        () => null,
      );
      return {
        id: operator.id,
        name: operator.name,
        href: composed
          ? `/organizations/${encodeURIComponent(composed.projection.organization.slug)}`
          : null,
      } satisfies SpaceOperatorLink;
    }),
  );
  return { events, operators };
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
  return space.place.address
    ? `${space.place.label}, ${space.place.address}`
    : space.place.label;
}

function eventDate(event: PublishedEventRead): string {
  return event.upcomingDate ?? event.dateOrCadence;
}

function eventSourceLabel(event: PublishedEventRead): string {
  return `${event.host} · ${event.sourceId}`;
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
}: {
  readonly space: PublicSpaceProjection;
  readonly connections: SpaceRecordConnections;
}) {
  const description =
    space.authoredDescription ??
    "An operator-approved Space connected to local activity.";

  return (
    <article className={`${styles["recordPage"]} bp-system`}>
      <div className={styles["frame"]}>
        <div className={styles["opening"]}>
          <header className={styles["header"]}>
            <p className={styles["status"]}>
              {space.lifecycle === "active"
                ? "Active Space"
                : `${space.lifecycle} Space`}
            </p>
            <h1 className={styles["title"]}>{space.displayName}</h1>
            <p className={styles["lede"]}>{description}</p>
          </header>

          <section className={styles["decision"]} aria-labelledby="space-facts">
            <h2 id="space-facts" className={styles["sectionHeading"]}>
              Plan your visit
            </h2>
            <dl className={styles["facts"]}>
              <div className={styles["fact"]}>
                <dt>Place</dt>
                <dd>{placeLabel(space)}</dd>
              </div>
              <div className={styles["fact"]}>
                <dt>Operator</dt>
                <dd>
                  <ul className={styles["inlineList"]}>
                    {connections.operators.map((operator) => (
                      <li key={operator.id}>{operatorContent(operator)}</li>
                    ))}
                  </ul>
                </dd>
              </div>
              <div className={styles["fact"]}>
                <dt>Access</dt>
                <dd>
                  {space.publicAccessSummary ??
                    "Ask the operator for current access details."}
                </dd>
              </div>
              <div className={styles["fact"]}>
                <dt>Space requests</dt>
                <dd>{requestLabel(space.cohortRequests)}</dd>
              </div>
              {space.publicAvailability ? (
                <div className={styles["fact"]}>
                  <dt>Published availability</dt>
                  <dd>
                    {space.publicAvailability.summary}
                    {space.publicAvailability.timezone
                      ? ` Times are shown in ${space.publicAvailability.timezone}.`
                      : ""}
                  </dd>
                </div>
              ) : null}
            </dl>
            <nav className={styles["actions"]} aria-label="Space links">
              {space.canonicalWebsite ? (
                <a
                  className={
                    styles[
                      space.links.request ? "secondaryAction" : "primaryAction"
                    ]
                  }
                  href={space.canonicalWebsite}
                  rel="noreferrer"
                  target="_blank"
                >
                  Visit the operator ↗
                </a>
              ) : null}
              {space.links.request ? (
                <Link
                  className={styles["primaryAction"]}
                  href={space.links.request}
                >
                  Ask to use this Space
                </Link>
              ) : null}
            </nav>
          </section>
        </div>

        <section
          className={styles["section"]}
          aria-labelledby="space-capabilities"
        >
          <h2 id="space-capabilities" className={styles["sectionHeading"]}>
            What you can do here
          </h2>

          {space.publicCapabilities.length > 0 ? (
            <ul className={styles["capabilityList"]}>
              {space.publicCapabilities.map((capability) => (
                <li className={styles["capability"]} key={capability.id}>
                  <h3>{capability.name}</h3>
                  <p>{capability.description}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles["empty"]}>
              No capabilities are published for this Space yet.
            </p>
          )}
        </section>

        <section className={styles["section"]} aria-labelledby="space-activity">
          <h2 id="space-activity" className={styles["sectionHeading"]}>
            Events here
          </h2>
          <p className={styles["sectionIntro"]}>
            Explore the event for its schedule and the host’s registration
            details.
          </p>
          {connections.events.length > 0 ? (
            <ul className={styles["eventList"]}>
              {connections.events.map((event) => (
                <li className={styles["eventRow"]} key={event.id}>
                  <Link className={styles["eventName"]} href={event.detailPath}>
                    {event.name}
                  </Link>
                  <p className={styles["eventMeta"]}>
                    {eventDate(event)} · {eventSourceLabel(event)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles["empty"]}>
              No current Events are linked to this Place. Browse the full
              calendar for source-backed activity across Buffalo.
            </p>
          )}
          <Link className={styles["textLink"]} href="/events">
            Browse all Events
          </Link>
        </section>

        <details className={styles["recordDetails"]}>
          <summary>About this Space record</summary>
          <p className={styles["sectionIntro"]}>
            The operator controls access, rules, availability, and
            participation. This page reflects their published information.
            Confirm current details with the operator before visiting.
          </p>
          {space.links.correction ? (
            <a className={styles["textLink"]} href={space.links.correction}>
              Suggest a correction
            </a>
          ) : null}
        </details>

        <footer className={styles["footer"]}>
          <p>
            Space record updated{" "}
            {new Date(space.updatedAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
              timeZone: "America/New_York",
            })}
            .
          </p>
          <Link className={styles["textLink"]} href="/spaces">
            All Spaces
          </Link>
        </footer>
      </div>
    </article>
  );
}
