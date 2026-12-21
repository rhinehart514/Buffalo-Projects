import { HomeNext, HomePicks, HomeStart } from "./HomeStart";
import styles from "./HomeWeek.module.css";
import { NEXT_UP } from "./limits";
import type { HomeWeek as Week } from "./weekSelection";

import { Link } from "@/components/common/Link";
import { IndexPage } from "@/components/patterns/IndexPage";
import { SectionHead } from "@/components/patterns/PageHead";
import { compactPay } from "@/map/compactPay";
import { landmarkPhoto } from "@/places/photos";
import { PlaceBand } from "@/places/PlaceBand";
import type { AroundItem } from "@/projectRecord/added";

const number = (value: number) => value.toLocaleString("en-US");

function AllLink({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className={styles["all"]}>
      {children}
    </Link>
  );
}

/**
 * Home, "Build it in Buffalo." (12/21): say what you're making, with what is
 * coming up for builders to put in it, then the week in Buffalo for everyone
 * else, a few events and the newest jobs. The grain elevators run across the
 * top and the week's three numbers each open their list. Nothing is said
 * twice: the counts live in the head, the way around lives in the sidebar.
 */
export function HomeWeek({
  week,
  next,
}: {
  week: Week;
  next: readonly AroundItem[];
}) {
  const { figures, events, jobs } = week;
  return (
    <HomePicks>
      <IndexPage
        crumbs={[]}
        title="Build it in Buffalo."
        summary={null}
        band={
          <PlaceBand photo={landmarkPhoto("grain-elevators")} size="hero" />
        }
        head={
          <header className={styles["hero"]} data-fill-pane="">
            <div className={styles["heroCopy"]}>
              <h1 className={styles["heroTitle"]}>Build it in Buffalo.</h1>
              <p className={styles["heroLine"]}>
                Start a project, then add the jobs, money and events it needs.
              </p>
              <HomeStart />
              <p className={styles["heroNote"]}>
                Only you see it. Looking around needs no account.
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
                  label:
                    figures.newJobs === 1
                      ? "new job this week"
                      : "new jobs this week",
                },
                {
                  href: "/events",
                  value: figures.events,
                  label:
                    figures.events === 1
                      ? "event this week"
                      : "events this week",
                },
                {
                  href: "/funding",
                  value: figures.programsOpen,
                  label:
                    figures.programsOpen === 1
                      ? "program open"
                      : "programs open",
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
        {next.length > 0 ? (
          <HomeNext
            items={next}
            today={week.today}
            weeks={NEXT_UP.weeks}
            perWeek={NEXT_UP.perWeek}
          />
        ) : null}
        <div className={styles["two"]}>
          {events.length > 0 ? (
            <section
              aria-labelledby="home-events"
              className={styles["section"]}
            >
              <SectionHead
                id="home-events"
                title="Out in Buffalo this week"
                aside={<AllLink href="/events">All events</AllLink>}
              />
              <ul className={styles["rows"]}>
                {events.map((event) => (
                  <li key={event.key}>
                    <Link href={event.path} className={styles["row"]}>
                      <span
                        className={styles["day"]}
                        data-today={event.today ? "" : undefined}
                      >
                        {event.day}
                      </span>
                      <span className={styles["name"]}>{event.name}</span>
                      <span className={styles["place"]}>{event.place}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {jobs.length > 0 ? (
            <section aria-labelledby="home-jobs" className={styles["section"]}>
              <SectionHead
                id="home-jobs"
                title="New jobs this week"
                aside={<AllLink href="/new-this-week">All new jobs</AllLink>}
              />
              <ul className={styles["rows"]}>
                {jobs.map((job) => (
                  <li key={job.id}>
                    <Link href={job.path} className={styles["row"]}>
                      <span className={styles["name"]}>{job.title}</span>
                      <span className={styles["place"]}>{job.employer}</span>
                      {job.pay ? (
                        <span className={styles["pay"]}>
                          {compactPay(job.pay)}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </IndexPage>
    </HomePicks>
  );
}
