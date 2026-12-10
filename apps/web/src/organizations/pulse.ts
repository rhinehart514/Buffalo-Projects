import type { OrganizationChanges } from "./changes";
import type { OrganizationPublicProjectionV1 } from "./contracts";
import type { PublicOrganizationOffering } from "./offeringContracts";
import { countLabel, eventDateLabel, nextOccurrence } from "./summary";

import { dayLabel, describeAge, type Freshness } from "@/record/freshness";

/**
 * One true sentence about what an organization is doing now, with its
 * evidence. `lead` is the claim; `detail` is what backs it up.
 */
export interface PulseLine {
  readonly key: "hiring" | "hosting" | "asking" | "quiet";
  readonly lead: string;
  readonly detail: string;
  /** In-page anchor for the section that lists the evidence. */
  readonly href: string | null;
}

export interface OrganizationPulse {
  readonly lines: readonly PulseLine[];
  /** Newest public-source read, as a plain age; null when no source was read. */
  readonly checked: Freshness | null;
  /** Who stands behind the page: its team, or only the public sources it was built from. */
  readonly standsBehind: string;
}

export interface OrganizationPulseInput {
  readonly projection: OrganizationPublicProjectionV1;
  readonly offerings: readonly Pick<
    PublicOrganizationOffering,
    "kind" | "title"
  >[];
  readonly changes: OrganizationChanges | null;
  /** Share of read roles that state pay, and the same across other employers. */
  readonly pay: {
    readonly listed: number;
    readonly total: number;
    readonly othersShare: number;
  } | null;
  /** Roles first listed inside the last week, by the first-seen ledger. */
  readonly newRoleCount: number;
  readonly nowMs: number;
}

const percent = (share: number) => `${Math.round(share * 100)}%`;

function hiringLine(input: OrganizationPulseInput): PulseLine {
  const { projection, changes, pay, newRoleCount, nowMs } = input;
  const roles = projection.jobs.length;
  const parts: string[] = [];
  const week = changes?.week ?? null;
  if (week && (week.opened > 0 || week.closed > 0)) {
    const moved = [
      week.opened > 0 ? `${week.opened.toLocaleString("en-US")} opened` : null,
      week.closed > 0 ? `${week.closed.toLocaleString("en-US")} closed` : null,
    ].filter(Boolean);
    parts.push(
      `${moved.join(" and ")} in the week to ${dayLabel(Date.parse(`${week.to}T12:00:00Z`), nowMs)}.`,
    );
  } else if (newRoleCount > 0) {
    parts.push(`${countLabel(newRoleCount, "role")} new this week.`);
  } else if (week) {
    parts.push("Nothing opened or closed in the last week.");
  }
  if (pay && pay.total >= 3) {
    parts.push(
      `Pay posted on ${pay.listed.toLocaleString("en-US")} of ${countLabel(pay.total, "role")}; other Buffalo employers post it on ${percent(pay.othersShare)} of theirs.`,
    );
  }
  if (changes?.daysListed) {
    parts.push(
      `Postings stay up a median of ${countLabel(changes.daysListed.days, "day")}.`,
    );
  }
  return {
    key: "hiring",
    lead: `Hiring for ${countLabel(roles, "role")}.`,
    detail: parts.join(" "),
    href: "#organization-jobs",
  };
}

function hostingLine(projection: OrganizationPublicProjectionV1): PulseLine {
  const events = projection.events;
  const first = events[0];
  const date = first ? nextOccurrence(first) : undefined;
  return {
    key: "hosting",
    lead: `Hosting ${countLabel(events.length, "event")}.`,
    detail: first
      ? `Next: ${first.name}${date ? `, ${eventDateLabel(date)}` : ""}.`
      : "",
    href: "#organization-events",
  };
}

function askingLine(
  offerings: OrganizationPulseInput["offerings"],
): PulseLine | null {
  const briefs = offerings.filter((offering) => offering.kind === "project");
  const volunteer = offerings.filter(
    (offering) => offering.kind === "volunteer",
  );
  if (briefs.length === 0 && volunteer.length === 0) {
    return null;
  }
  const wants = [
    briefs.length > 0 ? "builders" : null,
    volunteer.length > 0 ? "volunteers" : null,
  ].filter(Boolean);
  const first = briefs[0] ?? volunteer[0]!;
  return {
    key: "asking",
    lead: `Looking for ${wants.join(" and ")}.`,
    detail: `${first.title}${briefs.length + volunteer.length > 1 ? `, and ${briefs.length + volunteer.length - 1} more` : ""}.`,
    href: "#organization-offerings",
  };
}

/**
 * The first screen of an organization page, computed from what Buffalo
 * Projects already reads: job and event sources, the job history, and
 * whatever the organization has published itself. It asks the organization
 * for nothing and says plainly when only public sources stand behind it.
 */
export function organizationPulse(
  input: OrganizationPulseInput,
): OrganizationPulse {
  const { projection, offerings, nowMs } = input;
  const lines: PulseLine[] = [];
  if (projection.jobs.length > 0) {
    lines.push(hiringLine(input));
  }
  if (projection.events.length > 0) {
    lines.push(hostingLine(projection));
  }
  const asking = askingLine(offerings);
  if (asking) {
    lines.push(asking);
  }
  if (lines.length === 0) {
    lines.push({
      key: "quiet",
      lead: "Nothing listed right now.",
      detail: "No open roles or upcoming events were found at its sources.",
      href: null,
    });
  }
  const newestRead = Math.max(
    ...projection.sources
      .filter((source) => source.status !== "failed")
      .map((source) => Date.parse(source.observedAt)),
  );
  return {
    lines,
    checked: Number.isFinite(newestRead)
      ? describeAge(newestRead, nowMs)
      : null,
    standsBehind:
      projection.organization.stewardship === "stewarded"
        ? `Managed by the ${projection.organization.displayName} team.`
        : `Built from public listings. ${projection.organization.displayName} has not confirmed this page yet.`,
  };
}
