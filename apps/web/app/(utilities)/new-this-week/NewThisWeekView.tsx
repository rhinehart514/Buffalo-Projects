import Link from "next/link";

import styles from "./NewThisWeekView.module.css";

import type { NewThisWeek } from "@/changes/newThisWeek";

function formatDay(value: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    timeZone: "America/New_York",
  }).format(new Date(value.length === 10 ? `${value}T12:00:00Z` : value));
}

export function NewThisWeekView({
  title,
  update,
}: {
  title: string;
  update: NewThisWeek;
}) {
  const { jobs, events } = update;
  return (
    <main className={`${styles["page"]} bp-system`}>
      <div className={styles["wrap"]}>
        <header className={styles["heading"]}>
          <p className={styles["eyebrow"]}>Buffalo Projects / New this week</p>
          <h1>{title}</h1>
          <p className={styles["description"]}>
            First seen between {formatDay(update.since)} and{" "}
            {formatDay(update.asOf)}. A listing counts as new on the day it
            first appears in a published refresh, not on the date its source
            says it was posted. Events are listed most useful to builders first,
            then by date.
          </p>
        </header>
        <section aria-labelledby="new-events" className={styles["section"]}>
          <h2 id="new-events">
            {events.length} new upcoming event{events.length === 1 ? "" : "s"}
          </h2>
          {events.length === 0 ? (
            <p className={styles["empty"]}>No new events this week.</p>
          ) : (
            <ol className={styles["list"]}>
              {events.map((event) => (
                <li key={event.id}>
                  <span>
                    {event.upcomingDate ? formatDay(event.upcomingDate) : ""} ·{" "}
                    {event.host}
                  </span>
                  <Link href={event.detailPath}>{event.name}</Link>
                  <p>{event.venue}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
        <section aria-labelledby="new-jobs" className={styles["section"]}>
          <h2 id="new-jobs">
            {jobs.length} new job{jobs.length === 1 ? "" : "s"}
          </h2>
          {jobs.length === 0 ? (
            <p className={styles["empty"]}>No new jobs this week.</p>
          ) : (
            <>
              <p className={styles["note"]}>
                Most relevant to builders first: roles for people building
                projects, companies, or technology, as classified by a model.
                Unrated roles come last.
              </p>
              <ol className={styles["list"]}>
                {jobs.map((job) => (
                  <li key={job.id}>
                    <span>
                      {job.employer} · first seen {formatDay(job.firstSeenAt)}
                    </span>
                    <Link href={job.detailPath}>{job.title}</Link>
                    <p>{[job.location, job.pay].filter(Boolean).join(" · ")}</p>
                  </li>
                ))}
              </ol>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
