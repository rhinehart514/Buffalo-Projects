import styles from "./NewThisWeekView.module.css";

import { Link } from "@/components/common/Link";
import {
  IndexGroup,
  IndexPage,
  IndexRow,
} from "@/components/patterns/IndexPage";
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
  const eventsTitle = `${events.length} new upcoming event${events.length === 1 ? "" : "s"}`;
  const jobsTitle = `${jobs.length} new opening${jobs.length === 1 ? "" : "s"}`;
  const employersTitle = `${addedEmployers.length} employer${addedEmployers.length === 1 ? "" : "s"} added`;
  return (
    <IndexPage
      crumbs={[{ label: "Buffalo Projects", href: "/" }]}
      title={title}
      summary={`${eventsTitle} · ${jobsTitle} · first seen ${formatDay(update.since)} to ${formatDay(update.asOf)}`}
      jump={[
        { id: "new-events", label: "Events", count: events.length },
        { id: "new-jobs", label: "Jobs", count: jobs.length },
        ...(addedEmployers.length
          ? [
              {
                id: "added-employers",
                label: "Employers added",
                count: addedEmployers.length,
              },
            ]
          : []),
      ]}
      aside={
        <p>
          A listing counts as new on the day it first appears in a published
          refresh, not on the date its source says it was posted. Events are
          listed most useful to builders first, then by date.
        </p>
      }
    >
      <IndexGroup
        id="new-events"
        title={eventsTitle}
        rows={events.slice(0, NEW_THIS_WEEK_LIMITS.events).map((event) => (
          <IndexRow
            key={event.id}
            href={event.detailPath}
            meta={[
              event.upcomingDate ? formatDay(event.upcomingDate) : null,
              event.host,
            ]
              .filter(Boolean)
              .join(" · ")}
            title={event.name}
            detail={event.venue}
          />
        ))}
      >
        {events.length === 0 ? (
          <p className={styles["note"]}>No new events this week.</p>
        ) : null}
      </IndexGroup>
      {events.length > NEW_THIS_WEEK_LIMITS.events ? (
        <p className={styles["note"]}>
          Showing the first {NEW_THIS_WEEK_LIMITS.events}.{" "}
          <Link href="/events">See every upcoming event</Link>.
        </p>
      ) : null}
      <IndexGroup
        id="new-jobs"
        title={jobsTitle}
        rows={jobs.slice(0, NEW_THIS_WEEK_LIMITS.jobs).map((job) => (
          <IndexRow
            key={job.id}
            href={job.detailPath}
            meta={`${job.employer} · first seen ${formatDay(job.firstSeenAt)}`}
            title={job.title}
            detail={[job.location, job.pay].filter(Boolean).join(" · ")}
          />
        ))}
      >
        <p className={styles["note"]}>
          {jobs.length === 0
            ? "No new openings this week."
            : "Most relevant to builders first: roles for people building projects, companies, or technology, as classified by a model. Unrated roles come last."}
        </p>
      </IndexGroup>
      {jobs.length > NEW_THIS_WEEK_LIMITS.jobs ? (
        <p className={styles["note"]}>
          Showing the {NEW_THIS_WEEK_LIMITS.jobs} most relevant to builders.{" "}
          <Link href="/jobs">See every open job</Link>.
        </p>
      ) : null}
      {addedEmployers.length > 0 ? (
        <IndexGroup
          id="added-employers"
          title={employersTitle}
          rows={addedEmployers
            .slice(0, NEW_THIS_WEEK_LIMITS.employers)
            .map((employer) => (
              <IndexRow
                key={employer.employerPath}
                href={employer.employerPath}
                meta={`added ${formatDay(employer.firstSeenAt)}`}
                title={employer.employer}
                side={`${employer.openings} current opening${employer.openings === 1 ? "" : "s"}`}
              />
            ))}
        >
          <p className={styles["note"]}>
            We started reading these job boards this week. Their {addedOpenings}{" "}
            opening{addedOpenings === 1 ? " was" : "s were"} already posted when
            we added them, so {addedOpenings === 1 ? "it isn't" : "they aren't"}{" "}
            counted as new jobs above.
          </p>
        </IndexGroup>
      ) : null}
      {addedEmployers.length > NEW_THIS_WEEK_LIMITS.employers ? (
        <p className={styles["note"]}>
          And {addedEmployers.length - NEW_THIS_WEEK_LIMITS.employers} more.{" "}
          <Link href="/jobs">See every open job</Link>.
        </p>
      ) : null}
    </IndexPage>
  );
}
