import type { ReactNode } from "react";

import { EventGrid } from "./EventGrid";

import { SendLink } from "@/components/common/SendLink";
import {
  type IndexCrumb,
  IndexGroup,
  IndexLinks,
  IndexNote,
  IndexPage,
} from "@/components/patterns/IndexPage";
import type { EventListGroup, HostLink, TopicLink } from "@/events/topicPages";

export interface EventListViewProps {
  readonly title: string;
  /** One short line of counts under the heading. */
  readonly summary: ReactNode;
  /** Steps above this page; the heading names the page itself. */
  readonly crumbs?: readonly IndexCrumb[];
  readonly groups: readonly EventListGroup[];
  readonly emptyText: string;
  /** Topic links; `currentTopic` marks the topic this page lists. */
  readonly topics: readonly (TopicLink & { count?: number })[];
  readonly currentTopic?: string;
  readonly calendar?: { httpsUrl: string; webcalUrl: string } | null;
  readonly hosts?: readonly HostLink[];
  readonly hostsHeading?: string;
  /** Facts beside the listings: where, when, who. */
  readonly aside?: ReactNode;
  /** Answers and links to other pages, after the listings. */
  readonly more?: ReactNode;
  readonly structuredData?: object | null;
  /** A list worth sending as is (this weekend, a holiday): its path and title. */
  readonly share?: { path: string; title: string } | null;
}

/** Every event hub: the events by day or week first, then the rest. */
export function EventListView({
  title,
  summary,
  crumbs = [{ label: "Events", href: "/events" }],
  groups,
  emptyText,
  topics,
  currentTopic,
  calendar = null,
  hosts = [],
  hostsHeading = "Who hosts these events",
  aside = null,
  more = null,
  structuredData = null,
  share = null,
}: EventListViewProps) {
  return (
    <IndexPage
      crumbs={crumbs}
      title={title}
      summary={summary}
      actions={
        calendar || share ? (
          <>
            {share ? (
              <SendLink
                kind="list"
                variant="link"
                path={share.path}
                title={share.title}
                label="Send this list"
              />
            ) : null}
            {calendar ? (
              <>
                <a href={calendar.webcalUrl}>Subscribe in your calendar</a>
                <a href={calendar.httpsUrl}>Download .ics</a>
              </>
            ) : null}
          </>
        ) : null
      }
      jump={groups.map((group) => ({
        id: `group-${group.id}`,
        label: group.label,
        count: group.rows.length,
      }))}
      structuredData={structuredData}
      filtersLabel="Event topics"
      filters={topics.map((topic) => ({
        href: topic.path,
        label: topic.label,
        count: topic.count,
      }))}
      currentFilter={topics.find((topic) => topic.slug === currentTopic)?.path}
      aside={aside}
      more={
        <>
          {more}
          <IndexLinks
            title={hostsHeading}
            links={hosts.map((host) => ({
              href: host.path,
              label: host.name,
              count: host.eventCount,
            }))}
          />
          <IndexNote>
            Every event is independently organized. Buffalo Projects lists what
            the host published and links to their page; check the time, cost,
            and registration with the host before you go.
          </IndexNote>
        </>
      }
    >
      {groups.length === 0 ? (
        <IndexNote>{emptyText}</IndexNote>
      ) : (
        groups.map((group) => (
          <IndexGroup
            key={group.id}
            id={`group-${group.id}`}
            title={group.label}
            count={group.rows.length}
            rows={[]}
          >
            <EventGrid label={group.label} rows={group.rows} />
          </IndexGroup>
        ))
      )}
    </IndexPage>
  );
}
