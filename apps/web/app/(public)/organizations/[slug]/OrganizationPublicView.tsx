import Link from "next/link";

import styles from "./OrganizationRecord.module.css";

import { managedResourceHref } from "@/lib/managedResourceRoutes";
import type { OrganizationPublicProjectionV1 } from "@/organizations/contracts";
import {
  offeringKindLabels,
  type PublicOrganizationOffering,
} from "@/organizations/offeringContracts";

export interface OrganizationSpaceLink {
  readonly displayName: string;
  readonly href: string;
  readonly placeLabel: string;
  readonly summary: string | null;
}

function countLabel(count: number, singular: string, plural = `${singular}s`) {
  return `${count.toLocaleString("en-US")} ${count === 1 ? singular : plural}`;
}

function statusLabel(value: string): string {
  return value
    .split("-")
    .map((part) => `${part.slice(0, 1).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}

function dateLabel(value: string): string {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) {
    return "Date unavailable";
  }
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "America/New_York",
  }).format(new Date(timestamp));
}

function sourceDateLabel(
  status: OrganizationPublicProjectionV1["sources"][number]["status"],
  value: string,
): string {
  return `${status === "connected" ? "Updated" : "Observed"} ${dateLabel(value)}`;
}

export function organizationDescription(
  projection: OrganizationPublicProjectionV1,
): string {
  return (
    projection.organization.authoredDescription?.trim() ||
    `Find jobs and events connected to ${projection.organization.displayName}. Check each listing for details from its publisher.`
  );
}

function stewardshipHref(
  organization: OrganizationPublicProjectionV1["organization"],
): string {
  return organization.stewardship === "stewarded"
    ? managedResourceHref("organization", organization.id)
    : `/organizations/${encodeURIComponent(organization.slug)}/claim`;
}

function stewardshipLabel(
  organization: OrganizationPublicProjectionV1["organization"],
): string {
  if (organization.stewardship === "unclaimed") {
    return "Request early access";
  }
  if (organization.stewardship === "pending") {
    return "Review access request";
  }
  return "Manage this Organization";
}

/** The single production renderer used by both the public route and draft preview. */
export function OrganizationPublicView({
  projection,
  spaces = [],
  offerings = [],
}: {
  readonly projection: OrganizationPublicProjectionV1;
  readonly spaces?: readonly OrganizationSpaceLink[];
  readonly offerings?: readonly PublicOrganizationOffering[];
}) {
  const { organization, jobs, events, sources, observedLocations } = projection;
  const description = organizationDescription(projection);
  const officialWebsite =
    organization.canonicalWebsite ??
    organization.authoredLinks.find((link) => link.kind === "website")?.url ??
    null;
  const additionalLinks = organization.authoredLinks.filter(
    (link) => link.url !== officialWebsite,
  );

  return (
    <article className={`${styles["recordPage"]} bp-system`}>
      <div className={styles["recordFrame"]}>
        <nav className={styles["breadcrumb"]} aria-label="Breadcrumb">
          <Link href="/organizations">Organizations</Link>
          <span aria-hidden="true">/</span>
          <span>{organization.displayName}</span>
        </nav>
        <div className={styles["identityLayout"]}>
          <header className={styles["recordHeader"]}>
            <p className={styles["eyebrow"]}>Organization</p>
            <h1 className={styles["title"]}>{organization.displayName}</h1>
            <p className={styles["lede"]}>{description}</p>
            {officialWebsite || additionalLinks.length > 0 ? (
              <div className={styles["actions"]}>
                {officialWebsite ? (
                  <a
                    className={styles["action"]}
                    href={officialWebsite}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Visit the official site ↗
                  </a>
                ) : null}
                {additionalLinks.map((link) => (
                  <a
                    className={styles["action"]}
                    href={link.url}
                    key={link.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {link.label} ↗
                  </a>
                ))}
              </div>
            ) : null}
          </header>
          <aside
            className={styles["participation"]}
            aria-label="Organization actions"
          >
            <p className={styles["eyebrow"]}>Get involved</p>
            <nav
              className={styles["activityNav"]}
              aria-label="Organization activity"
            >
              {(jobs.length > 0 || offerings.length === 0) && (
                <a href="#organization-jobs">
                  <span>Find a role</span>
                  <strong>{jobs.length}</strong>
                </a>
              )}
              {(events.length > 0 || offerings.length === 0) && (
                <a href="#organization-events">
                  <span>Attend an event</span>
                  <strong>{events.length}</strong>
                </a>
              )}
              {offerings.length > 0 && (
                <a href="#organization-offerings">
                  <span>Explore offerings</span>
                  <strong>{offerings.length}</strong>
                </a>
              )}

              {spaces.length > 0 ? (
                <a href="#organization-spaces">
                  <span>Explore its Spaces</span>
                  <strong>{spaces.length}</strong>
                </a>
              ) : null}
            </nav>
            <div className={styles["representative"]}>
              <h2>Represent this organization?</h2>
              <p>
                Organization editing is in early access. Request access for your
                team.
              </p>
              <Link
                className={styles["stewardshipLink"]}
                href={stewardshipHref(organization)}
              >
                {stewardshipLabel(organization)}{" "}
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          </aside>
        </div>

        {offerings.length > 0 && (
          <section
            className={styles["section"]}
            aria-labelledby="organization-offerings"
          >
            <div className={styles["sectionHeader"]}>
              <h2
                id="organization-offerings"
                className={styles["sectionHeading"]}
              >
                Offerings
              </h2>
              <p>Published by {organization.displayName}.</p>
            </div>
            <ul className={styles["relationList"]}>
              {offerings.map((offering) => (
                <li key={offering.id} className={styles["offeringRow"]}>
                  <p className={styles["relationMeta"]}>
                    {offeringKindLabels[offering.kind]}
                    {offering.deadline
                      ? ` · Until ${dateLabel(offering.deadline)}`
                      : ""}
                  </p>
                  <h3>{offering.title}</h3>
                  <p>{offering.description}</p>
                  {offering.audience && (
                    <p className={styles["relationMeta"]}>
                      For: {offering.audience}
                    </p>
                  )}
                  <a
                    className={styles["relationLink"]}
                    href={`/api/organizations/${encodeURIComponent(organization.id)}/offerings/${offering.id}/go`}
                    rel="nofollow"
                  >
                    {offering.action} at {new URL(offering.url).hostname} →
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {spaces.length > 0 ? (
          <section
            className={styles["section"]}
            aria-labelledby="organization-spaces"
          >
            <div className={styles["sectionHeader"]}>
              <p className={styles["eyebrow"]}>Operating places</p>
              <h2 id="organization-spaces" className={styles["sectionHeading"]}>
                Spaces
              </h2>
              <p className={styles["sectionIntro"]}>
                Places this Organization operates.
              </p>
            </div>
            <ul className={styles["relationList"]}>
              {spaces.map((space) => (
                <li key={space.href} className={styles["relationRow"]}>
                  <Link className={styles["relationLink"]} href={space.href}>
                    {space.displayName}
                  </Link>
                  <p className={styles["relationMeta"]}>
                    {space.placeLabel}
                    {space.summary ? ` · ${space.summary}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section
          className={styles["section"]}
          aria-labelledby="organization-events"
        >
          <div className={styles["sectionHeader"]}>
            <p className={styles["eyebrow"]}>Published activity</p>
            <h2 id="organization-events" className={styles["sectionHeading"]}>
              Events
            </h2>
            <p className={styles["sectionIntro"]}>
              Event hosts keep control of registration, timing, capacity, and
              attendance.
            </p>
          </div>
          {events.length > 0 ? (
            <ul className={styles["relationList"]}>
              {events.map((event) => (
                <li
                  key={`${event.sourceId}:${event.recordId}`}
                  className={styles["relationRow"]}
                >
                  <Link className={styles["relationLink"]} href={event.href}>
                    {event.name}
                  </Link>
                  <p className={styles["relationMeta"]}>
                    {event.occurrenceDates[0] ?? "Date not published"}
                    {event.venueLabel ? ` · ${event.venueLabel}` : ""} ·{" "}
                    Observed {dateLabel(event.observedAt)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles["empty"]}>
              No additional events are available from connected sources.
            </p>
          )}
        </section>

        <section
          className={styles["section"]}
          aria-labelledby="organization-jobs"
        >
          <div className={styles["sectionHeader"]}>
            <p className={styles["eyebrow"]}>Current openings</p>
            <h2 id="organization-jobs" className={styles["sectionHeading"]}>
              Jobs
            </h2>
            <p className={styles["sectionIntro"]}>
              Openings remain source-owned. Follow each credited source for
              requirements and the application decision.
            </p>
          </div>
          {jobs.length > 0 ? (
            <ul className={styles["relationList"]}>
              {jobs.map((job) => (
                <li
                  key={`${job.sourceId}:${job.recordId}`}
                  className={styles["relationRow"]}
                >
                  <Link className={styles["relationLink"]} href={job.href}>
                    {job.title}
                  </Link>
                  <p className={styles["relationMeta"]}>
                    {job.locationLabel} · Observed {dateLabel(job.observedAt)} ·{" "}
                    {job.sourceId}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles["empty"]}>
              No additional jobs are available from connected sources.
            </p>
          )}
        </section>

        <footer className={styles["recordFooter"]}>
          <details className={styles["details"]}>
            <summary>Source and stewardship</summary>
            <div className={styles["detailsBody"]}>
              <div className={styles["detailsColumn"]}>
                <p className={styles["detailsLabel"]}>Record state</p>
                <p className={styles["detailsText"]}>
                  {statusLabel(organization.identityState)} identity ·{" "}
                  {statusLabel(organization.stewardship).toLocaleLowerCase()}
                </p>
                <p className={styles["detailsText"]}>
                  {countLabel(observedLocations.length, "observed place")} ·
                  source records retain their owners
                </p>
                <Link
                  className={styles["correctionLink"]}
                  href={projection.corrections.href}
                >
                  Suggest a correction
                </Link>
              </div>
              <div className={styles["detailsColumn"]}>
                <p className={styles["detailsLabel"]}>Credited sources</p>
                {sources.length > 0 ? (
                  <ul className={styles["sourceList"]}>
                    {sources.map((source) => (
                      <li key={source.sourceId}>
                        <a
                          className={styles["sourceLink"]}
                          href={source.canonicalUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {source.ownerName} ↗
                        </a>
                        <span className={styles["sourceMeta"]}>
                          {source.status === "observed"
                            ? ""
                            : `${statusLabel(source.status)} · `}
                          {sourceDateLabel(source.status, source.observedAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={styles["detailsText"]}>
                    Source details are not available yet.
                  </p>
                )}
              </div>
            </div>
          </details>
        </footer>
      </div>
    </article>
  );
}
