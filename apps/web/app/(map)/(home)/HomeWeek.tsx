import { HomeCover } from "./HomeCover";
import styles from "./HomeWeek.module.css";
import type { HomeWeek as Week } from "./weekSelection";

import { Link } from "@/components/common/Link";
import {
  IndexPage,
  IndexRow,
  IndexRows,
} from "@/components/patterns/IndexPage";
import { SectionHead } from "@/components/patterns/PageHead";
import { DeadlineTile } from "@/components/ui/DeadlineTile";
import { Mark } from "@/components/ui/Mark";
import { JobsSinceYouLooked, NewSinceDot } from "@/jobs/SinceYouLooked";
import { compactPay } from "@/map/compactPay";
import { organizationMark } from "@/organizations/marks";
import { landmarkPhoto } from "@/places/photos";
import { PlaceBand } from "@/places/PlaceBand";

const number = (value: number) => value.toLocaleString("en-US");

function AllLink({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className={styles["all"]}>
      {children} →
    </Link>
  );
}

/**
 * "Buffalo, this week": the week in Buffalo and WNY on one page, built from
 * the same parts as every list. The grain elevators in ink across the top,
 * the week's three numbers large under the title, each opening its list,
 * then the events worth leaving the house for (their covers printed in the
 * same ink), the jobs that are new this week and the money closing soon.
 * Nothing is said twice: the counts live in the head, the way around lives
 * in the sidebar.
 */
export function HomeWeek({ week }: { week: Week }) {
  const { figures, events, jobDays, closing } = week;
  const jobs = jobDays.flatMap((day) =>
    day.jobs.map((job) => ({ ...job, day: day.label })),
  );
  return (
    <IndexPage
      crumbs={[]}
      title="Buffalo, this week"
      summary={null}
      band={<PlaceBand photo={landmarkPhoto("grain-elevators")} />}
      photo={
        <ul
          aria-label="This week, counted today"
          className={styles["figures"]}
          data-fill-pane=""
        >
          {[
            {
              href: "/new-this-week",
              value: figures.newJobs,
              label: "new jobs",
            },
            { href: "/events", value: figures.events, label: "events" },
            {
              href: "/funding",
              value: figures.programsOpen,
              label: "programs open",
            },
          ].map((figure) => (
            <li key={figure.label}>
              <Link href={figure.href} className={styles["figure"]}>
                <span className={styles["figureValue"]}>
                  {number(figure.value)}
                </span>{" "}
                <span className={styles["figureLabel"]}>{figure.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      }
    >
      {events.length > 0 ? (
        <section aria-labelledby="home-events" className={styles["section"]}>
          <SectionHead
            id="home-events"
            title="Worth leaving the house for"
            aside={<AllLink href="/events">All events</AllLink>}
          />
          <ul className={styles["events"]}>
            {events.map((event) => (
              <li key={event.key}>
                <Link href={event.path} className={styles["event"]}>
                  <HomeCover src={event.imagePath} date={event.date} />
                  <span className={styles["eventCopy"]}>
                    <span
                      className={styles["when"]}
                      data-today={event.today ? "" : undefined}
                    >
                      {event.when}
                    </span>
                    <span className={styles["eventName"]}>{event.name}</span>
                    <span className={styles["place"]}>{event.place}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {jobDays.length > 0 ? (
        <section aria-labelledby="home-jobs" className={styles["section"]}>
          <SectionHead
            id="home-jobs"
            title="New jobs this week"
            aside={<AllLink href="/new-this-week">All new jobs</AllLink>}
          />
          <JobsSinceYouLooked
            firstSeen={week.firstSeen}
            windowStart={week.newSince}
          />
          <IndexRows label="New jobs this week, newest first">
            {jobs.map((job) => (
              <IndexRow
                key={job.id}
                href={job.path}
                mark={
                  <Mark
                    name={job.employer}
                    src={organizationMark(job.employer)?.src}
                  />
                }
                title={job.title}
                meta={[job.employer, job.pay ? compactPay(job.pay) : null]
                  .filter(Boolean)
                  .join(" · ")}
                side={
                  <span className={styles["jobDay"]}>
                    <NewSinceDot at={job.firstSeen} />
                    {job.day}
                  </span>
                }
              />
            ))}
          </IndexRows>
        </section>
      ) : null}
      {closing.length > 0 ? (
        <section aria-labelledby="home-closing" className={styles["section"]}>
          <SectionHead
            id="home-closing"
            title="Closing soon"
            aside={<AllLink href="/funding">All funding</AllLink>}
          />
          <ul className={styles["deadlines"]}>
            {closing.map((program) => (
              <li key={program.id}>
                <Link href={program.path} className={styles["deadline"]}>
                  <DeadlineTile
                    days={program.days}
                    title={program.name}
                    detail={[
                      program.closes,
                      program.name.includes(program.organizer)
                        ? null
                        : program.organizer,
                      program.award,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </IndexPage>
  );
}
