import Link from "next/link";
import type { ReactNode } from "react";

import styles from "./EventListView.module.css";

import type {
  EventListGroup,
  EventListRow,
  HostLink,
  TopicLink,
} from "@/events/topicPages";

export interface EventListViewProps {
  readonly title: string;
  readonly intro: ReactNode;
  /** Breadcrumb trail above the heading; the last step is this page. */
  readonly crumbs: readonly { label: string; href?: string }[];
  readonly groups: readonly EventListGroup[];
  readonly emptyText: string;
  /** Topic chips; `current` marks the topic this page lists. */
  readonly topics: readonly (TopicLink & { count?: number })[];
  readonly currentTopic?: string;
  readonly showRowTopics?: boolean;
  readonly calendar?: { httpsUrl: string; webcalUrl: string } | null;
  readonly hosts?: readonly HostLink[];
  readonly hostsHeading?: string;
}

function Row({ row, showTopics }: { row: EventListRow; showTopics: boolean }) {
  const when = [row.dateLabel, row.timeLabel].filter(Boolean).join(" · ");
  return (
    <li>
      <span className={styles["when"]}>{when}</span>
      <Link href={row.path} className={styles["name"]}>
        {row.name}
      </Link>
      <p className={styles["where"]}>
        {row.venue ? `${row.venue} · ` : ""}
        Hosted by{" "}
        {row.hostPath ? <Link href={row.hostPath}>{row.host}</Link> : row.host}
      </p>
      {showTopics && row.topics.length > 0 ? (
        <p className={styles["rowTopics"]}>
          {row.topics.map((topic) => (
            <Link key={topic.slug} href={topic.path}>
              {topic.label}
            </Link>
          ))}
        </p>
      ) : null}
    </li>
  );
}

export function EventListView({
  title,
  intro,
  crumbs,
  groups,
  emptyText,
  topics,
  currentTopic,
  showRowTopics = false,
  calendar = null,
  hosts = [],
  hostsHeading = "Who hosts these events",
}: EventListViewProps) {
  return (
    <main className={`${styles["page"]} bp-system`}>
      <div className={styles["wrap"]}>
        <header className={styles["heading"]}>
          <nav aria-label="Breadcrumb" className={styles["crumbs"]}>
            {crumbs.map((crumb, index) => (
              <span key={crumb.label}>
                {crumb.href ? (
                  <Link href={crumb.href}>{crumb.label}</Link>
                ) : (
                  <span aria-current="page">{crumb.label}</span>
                )}
                {index < crumbs.length - 1 ? " /" : ""}
              </span>
            ))}
          </nav>
          <h1>{title}</h1>
          <div className={styles["description"]}>{intro}</div>
          {calendar ? (
            <p className={styles["actions"]}>
              <a href={calendar.webcalUrl}>Subscribe in your calendar</a>
              <a href={calendar.httpsUrl}>Download .ics</a>
              <Link href="/events">Map of every Buffalo event</Link>
            </p>
          ) : null}
          {topics.length > 0 ? (
            <nav aria-label="Event topics">
              <ul className={styles["chips"]}>
                {topics.map((topic) => (
                  <li key={topic.slug}>
                    <Link
                      href={topic.path}
                      aria-current={
                        topic.slug === currentTopic ? "page" : undefined
                      }
                    >
                      {topic.label}
                      {topic.count === undefined ? "" : ` · ${topic.count}`}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </header>
        {groups.length === 0 ? (
          <p className={styles["empty"]}>{emptyText}</p>
        ) : (
          groups.map((group) => (
            <section
              key={group.id}
              aria-labelledby={`group-${group.id}`}
              className={styles["section"]}
            >
              <h2 id={`group-${group.id}`}>
                {group.label} · {group.rows.length}
              </h2>
              <ol className={styles["list"]}>
                {group.rows.map((row) => (
                  <Row key={row.id} row={row} showTopics={showRowTopics} />
                ))}
              </ol>
            </section>
          ))
        )}
        {hosts.length > 0 ? (
          <section aria-labelledby="hosts" className={styles["section"]}>
            <h2 id="hosts">{hostsHeading}</h2>
            <ul className={styles["hosts"]}>
              {hosts.map((host) => (
                <li key={host.name}>
                  {host.path ? (
                    <Link href={host.path}>{host.name}</Link>
                  ) : (
                    host.name
                  )}{" "}
                  <span>· {host.eventCount} upcoming</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <p className={styles["note"]}>
          Every event is independently organized. Buffalo Projects lists what
          the host published and links to their page; check the time, cost, and
          registration with the host before you go.
        </p>
      </div>
    </main>
  );
}
