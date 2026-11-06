import Link from "next/link";

import styles from "./NewThisWeekView.module.css";

import { NEW_THIS_WEEK_LIMITS, type NewThisWeek } from "@/queries/newThisWeek";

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
  const addedEmployers = update.addedEmployers ?? [];
  const addedOpenings = addedEmployers.reduce(
    (total, employer) => total + employer.openings,
    0,
  );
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
              {events.slice(0, NEW_THIS_WEEK_LIMITS.events).map((event) => (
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
          {events.length > NEW_THIS_WEEK_LIMITS.events ? (
            <p className={styles["note"]}>
              Showing the first {NEW_THIS_WEEK_LIMITS.events}.{" "}
              <Link href="/events">See every upcoming event</Link>.
            </p>
          ) : null}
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
                {jobs.slice(0, NEW_THIS_WEEK_LIMITS.jobs).map((job) => (
                  <li key={job.id}>
                    <span>
                      {job.employer} · first seen {formatDay(job.firstSeenAt)}
                    </span>
                    <Link href={job.detailPath}>{job.title}</Link>
                    <p>{[job.location, job.pay].filter(Boolean).join(" · ")}</p>
                  </li>
                ))}
              </ol>
              {jobs.length > NEW_THIS_WEEK_LIMITS.jobs ? (
                <p className={styles["note"]}>
                  Showing the {NEW_THIS_WEEK_LIMITS.jobs} most relevant to
                  builders. <Link href="/jobs">See every open job</Link>.
                </p>
              ) : null}
            </>
          )}
        </section>
        {addedEmployers.length > 0 ? (
          <section
            aria-labelledby="added-employers"
            className={styles["section"]}
          >
            <h2 id="added-employers">
              {addedEmployers.length} employer
              {addedEmployers.length === 1 ? "" : "s"} added
            </h2>
            <p className={styles["note"]}>
              We started reading these job boards this week. Their{" "}
              {addedOpenings} opening{addedOpenings === 1 ? " was" : "s were"}{" "}
              already posted when we added them, so{" "}
              {addedOpenings === 1 ? "it isn't" : "they aren't"} counted as new
              jobs above.
            </p>
            <ol className={styles["list"]}>
              {addedEmployers
                .slice(0, NEW_THIS_WEEK_LIMITS.employers)
                .map((employer) => (
                  <li key={employer.employerPath}>
                    <span>added {formatDay(employer.firstSeenAt)}</span>
                    <Link href={employer.employerPath}>
                      {employer.employer}
                    </Link>
                    <p>
                      {employer.openings} open job
                      {employer.openings === 1 ? "" : "s"}
                    </p>
                  </li>
                ))}
            </ol>
            {addedEmployers.length > NEW_THIS_WEEK_LIMITS.employers ? (
              <p className={styles["note"]}>
                And {addedEmployers.length - NEW_THIS_WEEK_LIMITS.employers}{" "}
                more. <Link href="/jobs">See every open job</Link>.
              </p>
            ) : null}
          </section>
        ) : null}
      </div>
    </main>
  );
}
