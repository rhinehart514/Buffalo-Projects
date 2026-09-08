import Link from "next/link";
import type { ReactNode } from "react";

import styles from "./SpaceRecord.module.css";

import type { PublishedEventRead } from "@/composition/publicReads";
import { managedResourceHref } from "@/lib/managedResourceRoutes";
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
    <article className={`${styles["recordPage"]} bp-system`}>
      <div className={styles["frame"]}>
        <nav className={styles["breadcrumb"]} aria-label="Breadcrumb">
          <Link href="/spaces">Spaces</Link>
          <span aria-hidden="true">/</span>
          <span>{space.displayName}</span>
        </nav>
        <div className={styles["opening"]}>
          <header className={styles["header"]}>
            <p className={styles["status"]}>
              {space.lifecycle === "active"
                ? "Active Space"
                : `${space.lifecycle} Space`}
            </p>
            <h1 className={styles["title"]}>{space.displayName}</h1>
            <p className={styles["lede"]}>{description}</p>
            <nav className={styles["pageNav"]} aria-label="Explore this Space">
              <a href="#space-capabilities">
                What you can do <span aria-hidden="true">↓</span>
              </a>
              {!preview ? (
                <a href="#space-activity">
                  Events here <span aria-hidden="true">↓</span>
                </a>
              ) : null}
            </nav>
            <div className={styles["groupPath"]}>
              <p className={styles["eyebrow"]}>Coming with a group?</p>
              <p>
                {space.cohortRequests === "open"
                  ? "Bring your Cohort’s work, group size, and intended dates to the operator. Requests start from your managed Cohort."
                  : space.cohortRequests === "invited"
                    ? "The operator accepts group requests by invitation. Contact them before planning a group visit."
                    : "Group requests are closed. Check the operator’s site for other ways to take part."}
              </p>
              {space.cohortRequests === "open" ? (
                <Link
                  className={styles["textLink"]}
                  href={`/manage/cohorts?space=${encodeURIComponent(space.id)}`}
                >
                  Choose your Cohort →
                </Link>
              ) : null}
            </div>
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

        {!preview ? (
          <section
            className={styles["section"]}
            aria-labelledby="space-activity"
          >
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
                    <Link
                      className={styles["eventName"]}
                      href={event.detailPath}
                    >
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
        ) : null}

        <details className={styles["recordDetails"]}>
          <summary>About this Space record</summary>
          <p className={styles["sectionIntro"]}>
            The operator controls access, rules, availability, and
            participation. This page reflects their{" "}
            {preview ? "saved" : "published"} information. Confirm current
            details with the operator before visiting.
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
          <div className={styles["footerActions"]}>
            <Link className={styles["textLink"]} href="/spaces">
              All Spaces
            </Link>
            {!preview ? (
              <Link
                className={styles["textLink"]}
                href={managedResourceHref("space", space.id)}
              >
                Operator management →
              </Link>
            ) : null}
          </div>
        </footer>
      </div>
    </article>
  );
}
