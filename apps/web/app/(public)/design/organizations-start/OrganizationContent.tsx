"use client";

import styles from "./Study.module.css";

import { Button } from "@/components/ui/Button";
import { ArrowUpRight, Buildings, MapPin } from "@/icons";
import type { PublicMapItem } from "@/map/types";

export function OrganizationIdentity({
  organization,
}: {
  readonly organization: PublicMapItem;
}) {
  return (
    <>
      <span className={styles["monogram"]} aria-hidden>
        {organization.title.slice(0, 1)}
      </span>
      <p className={styles["location"]}>
        <MapPin aria-hidden size={16} />
        {organization.locationLabel}
      </p>
      <h2 className={styles["organizationName"]}>{organization.title}</h2>
    </>
  );
}

export function OrganizationOffers({
  organization,
}: {
  readonly organization: PublicMapItem;
}) {
  return (
    <section
      className={styles["offers"]}
      aria-label={`Openings at ${organization.title}`}
    >
      <div className={styles["sectionHeading"]}>
        <h3>Openings</h3>
        <span>{organization.openings?.length ?? 0} in this snapshot</span>
      </div>
      <ul className={styles["offerList"]}>
        {organization.openings?.slice(0, 5).map((opening) => (
          <li key={opening.id}>
            <a
              href={opening.sourceUrl ?? opening.detailPath}
              target="_blank"
              rel="noreferrer"
            >
              <span>
                <strong>{opening.title}</strong>
                <small>
                  {opening.locationLabel}
                  {opening.compensation ? ` · ${opening.compensation}` : ""}
                </small>
              </span>
              <ArrowUpRight size={20} aria-hidden />
            </a>
          </li>
        ))}
      </ul>
      <p className={styles["sourceNote"]}>
        Source snapshot · August 26, 2026. Check the publisher for availability
        and applications.
      </p>
    </section>
  );
}

export function OrganizationContent({
  organization,
  description,
  onManage,
}: {
  readonly organization: PublicMapItem;
  readonly description?: string;
  readonly onManage?: () => void;
}) {
  return (
    <div className={styles["profileContent"]}>
      <header>
        <OrganizationIdentity organization={organization} />
        <p className={styles["summary"]}>
          {description ?? organization.summary}
        </p>
        {organization.sourceUrl ? (
          <a
            className={styles["sourceLink"]}
            href={organization.sourceUrl}
            target="_blank"
            rel="noreferrer"
          >
            View credited source <ArrowUpRight size={16} aria-hidden />
          </a>
        ) : null}
      </header>
      <OrganizationOffers organization={organization} />
      <footer className={styles["profileFooter"]}>
        <details>
          <summary>About this information</summary>
          <p>
            Compiled from {organization.sourceName}. This is a dated layout
            example, not an organization-authored profile. Jobs keep their
            original publisher. Events and Spaces appear here when a supported
            connection exists.
          </p>
        </details>
        {onManage ? (
          <div className={styles["operatorInvitation"]}>
            <Buildings size={24} aria-hidden />
            <div>
              <strong>Help run {organization.title}?</strong>
              <p>
                Shape your introduction and make what you offer easier to find.
              </p>
              <Button variant="outline" onClick={onManage}>
                Try the owner preview
              </Button>
            </div>
          </div>
        ) : null}
      </footer>
    </div>
  );
}
