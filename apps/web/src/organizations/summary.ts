import type { OrganizationPublicProjectionV1 } from "@/organizationRecord/contracts";
import { todayIso } from "@/time/buffaloDate";

export function countLabel(
  count: number,
  singular: string,
  plural = `${singular}s`,
) {
  return `${count.toLocaleString("en-US")} ${count === 1 ? singular : plural}`;
}

/** Event dates are calendar days (YYYY-MM-DD), so format them without a zone shift. */
export function eventDateLabel(value: string | undefined): string {
  const timestamp = value ? Date.parse(`${value}T12:00:00Z`) : Number.NaN;
  if (!Number.isFinite(timestamp)) {
    return "Date to be announced";
  }
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(timestamp));
}

export function nextOccurrence(
  event: OrganizationPublicProjectionV1["events"][number],
): string | undefined {
  return (
    event.occurrenceDates.find((date) => date >= todayIso()) ??
    event.occurrenceDates[0]
  );
}

/** Names up to two distinct role titles and counts the rest. */
function hiringSummary(jobs: OrganizationPublicProjectionV1["jobs"]): string {
  const titles = [...new Set(jobs.map((job) => job.title))].slice(0, 2);
  const rest = jobs.filter((job) => !titles.includes(job.title)).length;
  const named = rest > 0 ? [...titles, countLabel(rest, "more role")] : titles;
  return `is hiring for ${named.length > 2 ? `${named.slice(0, -1).join(", ")}, and ${named.at(-1)}` : named.join(" and ")}`;
}

function eventSummary(
  events: OrganizationPublicProjectionV1["events"],
): string {
  const [first] = events;
  if (!first) {
    return "";
  }
  const date = nextOccurrence(first);
  const rest =
    events.length > 1
      ? ` and ${countLabel(events.length - 1, "more upcoming event")}`
      : "";
  return `hosts ${first.name}${date ? ` on ${eventDateLabel(date)}` : ""}${rest}`;
}

/** Names what is listed, so the summary reads as this page and no other. */
function listingSummary(projection: OrganizationPublicProjectionV1): string {
  const { organization, jobs, events } = projection;
  const listed = [
    jobs.length > 0 ? hiringSummary(jobs) : null,
    events.length > 0 ? eventSummary(events) : null,
  ].filter(Boolean);
  return listed.length > 0
    ? `${organization.displayName} ${listed.join(", and ")}.`
    : `${organization.displayName} has nothing listed on Buffalo Projects right now.`;
}

export function organizationDescription(
  projection: OrganizationPublicProjectionV1,
): string {
  return (
    projection.organization.authoredDescription?.trim() ||
    listingSummary(projection)
  );
}
