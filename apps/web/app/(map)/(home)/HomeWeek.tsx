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
import { PROJECTS_PATH } from "@/components/public/publicNavigation";
import { Mark } from "@/components/ui/Mark";
import { JobsSinceYouLooked, NewSinceDot } from "@/jobs/SinceYouLooked";
import { compactPay } from "@/map/compactPay";
import { organizationMark } from "@/organizations/marks";
import { landmarkPhoto } from "@/places/photos";
import { PlaceBand } from "@/places/PlaceBand";
import type { Around } from "@/profile/projects/around";
import { AroundYou } from "@/profile/projects/AroundYou";

const number = (value: number) => value.toLocaleString("en-US");

function AllLink({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className={styles["all"]}>
      {children}
    </Link>
  );
}

/**
 * "Buffalo, this week": the week in Buffalo and WNY on one page, built from
 * the same parts as every list. The grain elevators across the top,
 * the week's three numbers large under the title, each opening its list,
 * then what is coming up in Buffalo (the next Tuesday night, then the
 * soonest funding deadlines, the same rows Projects shows), the events
 * worth leaving the house for (each with its host's own cover) and
 * the jobs that are new this week.
 * Nothing is said twice: the counts live in the head, the way around lives
 * in the sidebar.
 */
export function HomeWeek({ week, around }: { week: Week; around: Around }) {
  const { figures, events, jobDays } = week;
  const jobs = jobDays.flatMap((day) =>
    day.jobs.map((job) => ({ ...job, day: day.label })),
  );
  return (
    <IndexPage
      crumbs={[]}
      title="Buffalo, this week"
      summary={null}
      band={<PlaceBand photo={landmarkPhoto("grain-elevators")} size="hero" />}
      head={
        <header className={styles["hero"]} data-fill-pane="">
          <div className={styles["heroCopy"]}>
            <h1 className={styles["heroTitle"]}>Buffalo, this week</h1>
            <p className={styles["heroLine"]}>
              Building something? See your last twelve weeks next to
              what&rsquo;s open.{" "}
              <Link href={PROJECTS_PATH} className={styles["all"]}>
                Start a project
              </Link>
            </p>
          </div>
          <ul
            aria-label="This week, counted today"
            className={styles["figures"]}
          >
            {[
              {
                href: "/new-this-week",
                value: figures.newJobs,
                label: figures.newJobs === 1 ? "new job" : "new jobs",
              },
              {
                href: "/events",
                value: figures.events,
                label: figures.events === 1 ? "event" : "events",
              },
              {
                href: "/funding",
                value: figures.programsOpen,
                label:
                  figures.programsOpen === 1 ? "program open" : "programs open",
              },
            ]
              // A count shows only when it isn't zero (DESIGN, Layouts).
              .filter((figure) => figure.value > 0)
              .map((figure) => (
                <li key={figure.label}>
                  <Link href={figure.href} className={styles["figure"]}>
                    <span className={styles["figureValue"]}>
                      {number(figure.value)}
                    </span>{" "}
                    <span className={styles["figureLabel"]}>
                      {figure.label}
                    </span>
                  </Link>
                </li>
              ))}
          </ul>
        </header>
      }
    >
      <AroundYou around={around} className={styles["section"]} />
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
    </IndexPage>
  );
}
