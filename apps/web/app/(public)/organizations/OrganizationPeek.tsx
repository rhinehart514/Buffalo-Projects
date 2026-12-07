import { directoryItem } from "./directoryItems";

import { Link } from "@/components/common/Link";
import {
  Peek,
  PeekFacts,
  PeekLinks,
  PeekNote,
  PeekSection,
} from "@/components/patterns/Peek";
import { Mark } from "@/components/ui/Mark";
import { loadOrganizationPage } from "@/organizations/pageRead";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

/** Roles and events listed in the panel; the full page lists the rest. */
const LISTED = 5;

function plural(count: number, one: string, many: string): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
}

/** "Hiring for 2 roles, hosting 1 event", or that nothing is open. */
function openLine(roles: number, events: number): string {
  const parts = [
    ...(roles > 0 ? [`hiring for ${plural(roles, "role", "roles")}`] : []),
    ...(events > 0 ? [`hosting ${plural(events, "event", "events")}`] : []),
  ];
  const line = parts.join(", ");
  return line
    ? `${line.charAt(0).toUpperCase()}${line.slice(1)}`
    : "Nothing open right now";
}

/**
 * An Organization as it opens beside the directory: what it has open, where,
 * and when a source last confirmed it, with its first roles and events. Only
 * the public projection; its own page keeps everything else.
 */
export async function OrganizationPeek({ slug }: { slug: string }) {
  const projection = await loadOrganizationPage(slug);
  if (!projection) {
    return (
      <PeekNote>
        This organization is no longer listed.{" "}
        <Link href={`/organizations/${encodeURIComponent(slug)}`}>
          Open its page
        </Link>{" "}
        for what we last saw.
      </PeekNote>
    );
  }
  const { organization } = projection;
  const item = directoryItem(projection);
  const today = todayIso();
  const events = projection.events
    .map((event) => ({
      event,
      next:
        [...event.occurrenceDates].sort().find((date) => date >= today) ?? null,
    }))
    .sort((left, right) =>
      (left.next ?? "9999").localeCompare(right.next ?? "9999"),
    );
  return (
    <Peek
      title={organization.displayName}
      mark={<Mark name={organization.displayName} src={item.mark} />}
      subtitle={openLine(item.jobCount, item.eventCount)}
    >
      {/* What it has open is the line under its name and the lists below;
          the facts are only what neither says. */}
      <PeekFacts
        facts={[
          {
            label: "This page",
            value:
              organization.stewardship === "stewarded"
                ? "Kept by its team"
                : "Built from public listings, not yet confirmed",
          },
          {
            label: "Where its listings are",
            value: item.location ?? "Not listed",
            unstated: !item.location,
          },
          {
            label: "Last confirmed",
            value: item.confirmedAt
              ? formatBuffaloDate(item.confirmedAt)
              : "No source read yet",
            unstated: !item.confirmedAt,
          },
          ...(item.website ? [{ label: "Website", value: item.website }] : []),
        ]}
      />
      {organization.authoredDescription?.trim() ? (
        <PeekSection title="In its own words">
          <p>{organization.authoredDescription.trim()}</p>
        </PeekSection>
      ) : null}
      {projection.jobs.length ? (
        <PeekSection title="Open roles">
          <PeekLinks
            links={projection.jobs.slice(0, LISTED).map((job) => ({
              href: job.href,
              label: job.title,
              meta: job.locationLabel,
            }))}
          />
        </PeekSection>
      ) : null}
      {events.length ? (
        <PeekSection title="Upcoming events">
          <PeekLinks
            links={events.slice(0, LISTED).map(({ event, next }) => ({
              href: event.href,
              label: event.name,
              meta: next
                ? formatBuffaloDate(next, {
                    weekday: "short",
                    month: "short",
                    year: undefined,
                  })
                : null,
            }))}
          />
        </PeekSection>
      ) : null}
    </Peek>
  );
}
