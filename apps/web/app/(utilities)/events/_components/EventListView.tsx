import type { ReactNode } from "react";

import { EventGrid } from "./EventGrid";
import styles from "./EventListView.module.css";

import { SendLink } from "@/components/common/SendLink";
import {
  type IndexCrumb,
  type IndexFilter,
  IndexGroup,
  IndexLinks,
  IndexNote,
  IndexPage,
} from "@/components/patterns/IndexPage";
import type { EventListGroup, HostLink, TopicLink } from "@/events/topicPages";
import { CalendarPlus } from "@/icons";

/** A page listing more than this shows each week's first few, then the rest on ask. */
const LONG_PAGE = 60;
const WEEK_VISIBLE = 8;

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
  /**
   * Chips that narrow this list in place of the topics (a holiday's own
   * kinds); the topics then sit with the links after the listings.
   */
  readonly chips?: {
    readonly label: string;
    readonly links: readonly IndexFilter[];
    readonly current?: string;
  } | null;
  readonly calendar?: { httpsUrl: string; webcalUrl: string } | null;
  /** "Have your AI watch this" for this list, beside its calendar. */
  readonly watch?: ReactNode;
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
  chips = null,
  calendar = null,
  watch = null,
  hosts = [],
  hostsHeading = "Who hosts these events",
  aside = null,
  more = null,
  structuredData = null,
  share = null,
}: EventListViewProps) {
  const total = groups.reduce((sum, group) => sum + group.rows.length, 0);
  const topicFilters = topics.map((topic) => ({
    href: topic.path,
    label: topic.label,
    count: topic.count,
  }));
  return (
    <IndexPage
      crumbs={crumbs}
      title={title}
      summary={summary}
      actions={
        calendar || share || watch ? (
          <>
            {watch}
            {share ? (
              <SendLink
                kind="list"
                variant="link"
                path={share.path}
                title={share.title}
                label="Send"
              />
            ) : null}
            {calendar ? (
              // One way in: a subscription, so the calendar keeps up as
              // hosts add dates.
              <a
                href={calendar.webcalUrl}
                className={styles["calendar"]}
                aria-label="Add to calendar"
              >
                <CalendarPlus aria-hidden="true" />
                <span>Add to calendar</span>
              </a>
            ) : null}
          </>
        ) : null
      }
      jump={groups.map((group) => ({
        id: `group-${group.id}`,
        label: group.day?.jumpLabel ?? group.label,
        count: group.rows.length,
      }))}
      structuredData={structuredData}
      filtersLabel={chips?.label ?? "Event topics"}
      filters={chips?.links ?? topicFilters}
      currentFilter={
        chips
          ? chips.current
          : topics.find((topic) => topic.slug === currentTopic)?.path
      }
      aside={aside}
      more={
        <>
          {more}
          {chips ? (
            <IndexLinks title="Event topics" links={topicFilters} />
          ) : null}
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
            <EventGrid
              label={group.label}
              rows={group.rows}
              oneDay={group.day !== undefined}
              visible={total > LONG_PAGE ? WEEK_VISIBLE : undefined}
            />
          </IndexGroup>
        ))
      )}
    </IndexPage>
  );
}
