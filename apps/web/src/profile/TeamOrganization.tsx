"use client";

import { Link } from "next-view-transitions";

import styles from "./Instrument.module.css";
import o from "./TeamOrganization.module.css";

import { targetIdFromHref } from "@/interest/contracts";
import type { TeamOrganization } from "@/teams/contracts";

const MONTH_DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

const day = (iso: string) =>
  MONTH_DAY.format(new Date(`${iso.slice(0, 10)}T12:00:00Z`));

/** Who stands behind the public page, in a word. */
const STANDING: Record<TeamOrganization["stewardship"], string> = {
  unclaimed: "its page isn’t confirmed yet",
  pending: "confirming its page",
  stewarded: "its page is confirmed",
  disputed: "its page is under review",
};

/** The line under the team's name: which Organization it speaks for. */
export function SpeaksFor({
  organization,
}: {
  organization: TeamOrganization;
}) {
  return (
    <p className={o["speaks"]}>
      Speaks for{" "}
      <Link href={organization.pageHref} className={o["orgLink"]}>
        {organization.name}
      </Link>{" "}
      · {STANDING[organization.stewardship]}
      {organization.interest.followers > 0
        ? ` · ${organization.interest.followers} following`
        : ""}
    </p>
  );
}

/** "3 interested · 2 want to hear", or nothing; plus whoever chose to be named. */
function InterestLine({
  organization,
  kind,
  href,
}: {
  organization: TeamOrganization;
  kind: "job" | "event";
  href: string;
}) {
  const said =
    organization.interest.perTarget[`${kind}:${targetIdFromHref(href)}`];
  if (!said || said.notify + said.interested === 0) {
    return null;
  }
  const counts = [
    said.interested > 0 ? `${said.interested} interested` : null,
    said.notify > 0 ? `${said.notify} want to hear` : null,
  ].filter(Boolean);
  return (
    <p className={o["said"]}>
      {counts.join(" · ")}
      {said.named.map((person, index) => (
        <span key={`${person.name}-${index}`} className={o["person"]}>
          {person.name}
          {person.note ? `: ${person.note}` : ""}
        </span>
      ))}
    </p>
  );
}

/**
 * What the Organization has out in the world, as its public record shows it:
 * its open roles, newest first, and its events at their next date. The team
 * sees what anyone could, gathered where the team works.
 */
export function TeamOrganizationWork({
  organization,
}: {
  organization: TeamOrganization;
}) {
  const moreRoles = organization.roleCount - organization.roles.length;
  return (
    <>
      <section className={styles["teamGroup"]} aria-labelledby="team-roles">
        <h2 id="team-roles" className={styles["groupLabel"]}>
          Open roles{" "}
          <span className={styles["mono"]}>{organization.roleCount}</span>
        </h2>
        {organization.roles.length === 0 ? (
          <p className={o["none"]}>
            No open roles on {organization.name}’s page right now.
          </p>
        ) : (
          <ul className={o["rows"]}>
            {organization.roles.map((role) => (
              <li key={role.href}>
                <Link href={role.href} className={o["row"]}>
                  <span className={o["when"]}>seen {day(role.seenAt)}</span>
                  <span className={o["what"]}>{role.title}</span>
                  <span className={o["where"]}>{role.where}</span>
                </Link>
                <InterestLine
                  organization={organization}
                  kind="job"
                  href={role.href}
                />
              </li>
            ))}
          </ul>
        )}
        {moreRoles > 0 ? (
          <Link href={organization.pageHref} className={o["more"]}>
            {moreRoles} more on its page
          </Link>
        ) : null}
      </section>

      <section className={styles["teamGroup"]} aria-labelledby="team-events">
        <h2 id="team-events" className={styles["groupLabel"]}>
          Coming up{" "}
          <span className={styles["mono"]}>{organization.eventCount}</span>
        </h2>
        {organization.events.length === 0 ? (
          <p className={o["none"]}>Nothing on its calendar yet.</p>
        ) : (
          <ul className={o["rows"]}>
            {organization.events.map((event) => (
              <li key={`${event.href}-${event.date}`}>
                <Link href={event.href} className={o["row"]}>
                  <span className={o["when"]}>{day(event.date)}</span>
                  <span className={o["what"]}>{event.name}</span>
                  <span className={o["where"]}>{event.where ?? ""}</span>
                </Link>
                <InterestLine
                  organization={organization}
                  kind="event"
                  href={event.href}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
