import styles from "./HomeWeek.module.css";
import type { HomeWeek as Week } from "./weekSelection";

import { Link } from "@/components/common/Link";
import {
  IndexLinks,
  IndexNote,
  IndexPage,
  IndexRow,
  IndexRows,
} from "@/components/patterns/IndexPage";
import { SectionHead } from "@/components/patterns/PageHead";
import { CoverImage } from "@/components/ui/CoverImage";
import { DeadlineTile } from "@/components/ui/DeadlineTile";
import { Mark } from "@/components/ui/Mark";
import { JobsSinceYouLooked, NewSinceDot } from "@/jobs/SinceYouLooked";
import { compactPay } from "@/map/compactPay";
import { MAP_PATH } from "@/map/view";
import { organizationMark } from "@/organizations/marks";
import { landmarkPhoto } from "@/places/photos";
import { PlaceBand } from "@/places/PlaceBand";
import { formatBuffaloDate } from "@/time/buffaloDate";

const number = (value: number) => value.toLocaleString("en-US");

function AllLink({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className={styles["all"]}>
      {children} →
    </Link>
  );
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** A card whose host posted no picture shows its day, the way a calendar would. */
function DateTile({ date }: { date: string }) {
  return (
    <span className={styles["dateTile"]} aria-hidden>
      <span className={styles["dateMonth"]}>
        {MONTHS[Number(date.slice(5, 7)) - 1]}
      </span>
      <span className={styles["dateDay"]}>{Number(date.slice(8, 10))}</span>
    </span>
  );
}

/**
 * "Buffalo, this week": the week in Buffalo and WNY on one page, built from
 * the same parts as every list. The grain elevators in ink across the top,
 * three numbers counted today beside the title, then the events worth
 * leaving the house for, the jobs that are new this week and the money
 * closing soon, each linked to its full list.
 */
export function HomeWeek({
  week,
  jobsOpen,
}: {
  week: Week;
  /** Every open job today, for the link to the full list. */
  jobsOpen: number;
}) {
  const { figures, events, jobDays, closing } = week;
  const day = formatBuffaloDate(week.today, {
    weekday: "long",
    year: undefined,
  });
  return (
    <IndexPage
      crumbs={[]}
      title="Buffalo, this week"
      summary={`${day} · Jobs, events and programs open in Buffalo and WNY, each linked to its source.`}
      band={<PlaceBand photo={landmarkPhoto("grain-elevators")} />}
      figures={[
        { value: number(figures.newJobs), label: "new jobs" },
        { value: number(figures.events), label: "events" },
        { value: number(figures.programsOpen), label: "programs open" },
      ]}
      more={
        <>
          <IndexLinks
            title="Everything in Buffalo"
            links={[
              { href: "/jobs", label: "Every open job", count: jobsOpen },
              { href: "/new-this-week", label: "New this week" },
              {
                href: "/events",
                label: "Events this week",
                count: figures.events,
              },
              { href: "/organizations", label: "Organizations" },
              {
                href: "/funding",
                label: "Money and programs",
                count: figures.programsOpen,
              },
              { href: MAP_PATH, label: "The map" },
            ]}
          />
          <IndexNote>
            A job counts as new the day it first appears in a refresh. Events
            are this week&apos;s seven days from today. Every deadline is the
            organizer&apos;s own date.
          </IndexNote>
        </>
      }
    >
      {events.length > 0 ? (
        <section aria-labelledby="home-events" className={styles["section"]}>
          <SectionHead
            id="home-events"
            title="Worth leaving the house for"
            aside={
              <AllLink href="/events">{`All ${number(figures.events)}`}</AllLink>
            }
          />
          <ul className={styles["events"]}>
            {events.map((event) => (
              <li key={event.key}>
                <Link href={event.path} className={styles["event"]}>
                  <span className={styles["cover"]}>
                    {event.imagePath ? (
                      <CoverImage
                        src={event.imagePath}
                        host={event.host}
                        sizes="(min-width: 1024px) 320px, 90vw"
                      />
                    ) : (
                      <DateTile date={event.date} />
                    )}
                  </span>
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
            count={figures.newJobs}
            aside={<AllLink href="/new-this-week">All new jobs</AllLink>}
          />
          <JobsSinceYouLooked
            firstSeen={week.firstSeen}
            windowStart={week.newSince}
          />
          <div className={styles["jobDays"]}>
            {jobDays.map((day) => (
              <section
                key={day.day}
                aria-label={`First seen ${day.label}`}
                className={styles["jobDay"]}
              >
                <h3 className={styles["jobDayHead"]}>
                  <span>{day.label}</span>
                  <span className={styles["jobDayCount"]}>
                    {number(day.count)} new
                  </span>
                </h3>
                <IndexRows label={`New jobs first seen ${day.label}`}>
                  {day.jobs.map((job) => (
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
                      side={<NewSinceDot at={job.firstSeen} />}
                    />
                  ))}
                </IndexRows>
              </section>
            ))}
          </div>
        </section>
      ) : null}
      {closing.length > 0 ? (
        <section aria-labelledby="home-closing" className={styles["section"]}>
          <SectionHead
            id="home-closing"
            title="Closing soon"
            aside={<AllLink href="/funding">All money and programs</AllLink>}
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
