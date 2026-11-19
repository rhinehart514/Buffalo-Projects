import Link from "next/link";
import type { ReactNode } from "react";

import {
  type HubCrumb,
  HubGroup,
  HubLinks,
  HubNote,
  HubPage,
  HubRow,
} from "../../_components/HubPage";

import type {
  EventListGroup,
  EventListRow,
  HostLink,
  TopicLink,
} from "@/events/topicPages";

export interface EventListViewProps {
  readonly title: string;
  /** One short line of counts under the heading. */
  readonly summary: ReactNode;
  /** Steps above this page; the heading names the page itself. */
  readonly crumbs?: readonly HubCrumb[];
  readonly groups: readonly EventListGroup[];
  readonly emptyText: string;
  /** Topic links; `currentTopic` marks the topic this page lists. */
  readonly topics: readonly (TopicLink & { count?: number })[];
  readonly currentTopic?: string;
  readonly showRowTopics?: boolean;
  readonly calendar?: { httpsUrl: string; webcalUrl: string } | null;
  readonly hosts?: readonly HostLink[];
  readonly hostsHeading?: string;
  /** Facts beside the listings: where, when, who. */
  readonly aside?: ReactNode;
  /** Answers and links to other pages, after the listings. */
  readonly more?: ReactNode;
  readonly structuredData?: object | null;
}

function Row({ row, showTopics }: { row: EventListRow; showTopics: boolean }) {
  return (
    <HubRow
      href={row.path}
      meta={[row.dateLabel, row.timeLabel].filter(Boolean).join(" · ")}
      title={row.name}
      detail={
        <>
          {row.venue ? `${row.venue} · ` : ""}
          Hosted by{" "}
          {row.hostPath ? (
            <Link href={row.hostPath}>{row.host}</Link>
          ) : (
            row.host
          )}
        </>
      }
      extra={
        showTopics && row.topics.length > 0
          ? row.topics.map((topic) => (
              <Link key={topic.slug} href={topic.path}>
                {topic.label}
              </Link>
            ))
          : null
      }
    />
  );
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
  showRowTopics = false,
  calendar = null,
  hosts = [],
  hostsHeading = "Who hosts these events",
  aside = null,
  more = null,
  structuredData = null,
}: EventListViewProps) {
  return (
    <HubPage
      crumbs={crumbs}
      title={title}
      summary={summary}
      actions={
        calendar ? (
          <>
            <a href={calendar.webcalUrl}>Subscribe in your calendar</a>
            <a href={calendar.httpsUrl}>Download .ics</a>
          </>
        ) : null
      }
      jump={groups.map((group) => ({
        id: `group-${group.id}`,
        label: group.label,
        count: group.rows.length,
      }))}
      structuredData={structuredData}
      aside={
        <>
          {aside}
          <HubLinks
            title="Event topics"
            current={topics.find((topic) => topic.slug === currentTopic)?.path}
            links={topics.map((topic) => ({
              href: topic.path,
              label: topic.label,
              count: topic.count,
            }))}
          />
        </>
      }
      more={
        <>
          {more}
          <HubLinks
            title={hostsHeading}
            links={hosts.map((host) => ({
              href: host.path,
              label: host.name,
              count: host.eventCount,
            }))}
          />
          <HubNote>
            Every event is independently organized. Buffalo Projects lists what
            the host published and links to their page; check the time, cost,
            and registration with the host before you go.
          </HubNote>
        </>
      }
    >
      {groups.length === 0 ? (
        <HubNote>{emptyText}</HubNote>
      ) : (
        groups.map((group) => (
          <HubGroup
            key={group.id}
            id={`group-${group.id}`}
            title={group.label}
            count={group.rows.length}
            rows={group.rows.map((row) => (
              <Row key={row.id} row={row} showTopics={showRowTopics} />
            ))}
          />
        ))
      )}
    </HubPage>
  );
}
