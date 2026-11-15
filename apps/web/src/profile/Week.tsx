"use client";

import { Link } from "next-view-transitions";
import { useEffect, useState, type ReactNode } from "react";
import { z } from "zod";

import { personStatus } from "./listsModel";
import { CoverImage, Face, Thumb } from "./parts";
import { projectPath } from "./paths";
import type { CallRow, TableModel } from "./tableModel";
import w from "./Week.module.css";
import { composeWeek } from "./weekModel";

import { clientRequest } from "@/lib/http/clientRequest";

const WEEKDAY = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  timeZone: "UTC",
});

const WEEKDAY_LONG = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  timeZone: "UTC",
});

/** Only the parts of the public jobs read this page shows; anything else is ignored. */
const jobsReadSchema = z.object({
  jobs: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        employer: z
          .object({ name: z.string().optional() })
          .nullish()
          .catch(null),
        location: z
          .object({ display: z.string().optional() })
          .nullish()
          .catch(null),
        applicationUrl: z.string().nullish().catch(null),
        url: z.string().nullish().catch(null),
      }),
    )
    .catch([]),
  pagination: z
    .object({ totalMatching: z.number().optional() })
    .optional()
    .catch(undefined),
});

interface NewJob {
  readonly id: string;
  readonly title: string;
  readonly employer: string;
  readonly place: string;
  readonly url: string;
}

/** The newest jobs in Buffalo, read from the public index. Quietly empty on failure. */
function useNewJobs(): { jobs: readonly NewJob[]; total: number } | null {
  const [read, setRead] = useState<{
    jobs: readonly NewJob[];
    total: number;
  } | null>(null);
  useEffect(() => {
    let live = true;
    clientRequest<unknown>("/api/jobs?limit=4")
      .then((raw) => {
        const body = jobsReadSchema.parse(raw);
        if (!live) {
          return;
        }
        setRead({
          total: body.pagination?.totalMatching ?? 0,
          jobs: body.jobs.map((job) => ({
            id: job.id,
            title: job.title,
            employer: job.employer?.name ?? "",
            place: (job.location?.display ?? "")
              .replace(/, US$/, "")
              .replace(/, NY$/, ""),
            url: job.applicationUrl ?? job.url ?? "/jobs",
          })),
        });
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  return read;
}

function Section({
  title,
  count,
  more,
  children,
}: {
  title: string;
  count?: number | undefined;
  more?: { label: string; href: string } | undefined;
  children: ReactNode;
}) {
  return (
    <section className={w["section"]} aria-label={title}>
      <h2 className={w["head"]}>
        {title}{" "}
        {count !== undefined ? (
          <span className={w["count"]}>{count}</span>
        ) : null}
        {more ? (
          <Link href={more.href} className={w["more"]}>
            {more.label}
          </Link>
        ) : null}
      </h2>
      {children}
    </section>
  );
}

function EventOnDay({ call }: { call: CallRow }) {
  const host = call.from.split(" · ")[0] ?? call.from;
  const place = call.place?.split(",")[0]?.trim();
  return (
    <Link
      href={`/app?view=calls&call=${encodeURIComponent(call.id)}`}
      className={w["chip"]}
      data-going={call.going ? "true" : undefined}
    >
      {call.image ? (
        <span className={w["chipCover"]} aria-hidden>
          <CoverImage src={call.image} host={host} sizes="180px" />
        </span>
      ) : null}
      <span className={w["chipTitle"]}>{call.name}</span>{" "}
      <span className={w["chipSub"]}>
        {call.going ? <b>Going · </b> : null}
        {[host, place === host ? "" : place].filter(Boolean).join(" · ")}
      </span>
    </Link>
  );
}

/**
 * This week, the home: seven days across, so where a thing sits says when it
 * happens. Today is raised and holds what is waiting on you; events sit on
 * their day with their own pictures, the ones you're going to filled in. What
 * isn't on a day (your projects, who has your work, what's new in Buffalo)
 * sits underneath. On a phone the days stack into an agenda.
 */
export function WeekView({ model }: { model: TableModel }) {
  const week = composeWeek(model);
  const jobs = useNewJobs();
  const nextDay = week.days.find((day) => !day.today && day.events.length > 0);
  const nextCall = nextDay?.events[0];
  const nextUp =
    nextDay && nextCall
      ? {
          call: nextCall,
          when: WEEKDAY_LONG.format(new Date(`${nextDay.day}T12:00:00Z`)),
        }
      : null;
  return (
    <div className={w["page"]}>
      <ol className={w["days"]} aria-label="The next seven days">
        {week.days.map((day) => {
          const label = day.today
            ? "Today"
            : WEEKDAY.format(new Date(`${day.day}T12:00:00Z`));
          const empty =
            day.events.length === 0 && !(day.today && week.yours.length > 0);
          return (
            <li
              key={day.day}
              className={w["day"]}
              data-today={day.today ? "true" : undefined}
              data-empty={empty && !day.today ? "true" : undefined}
              aria-label={`${label} ${Number(day.day.slice(8))}`}
            >
              <h3 className={w["dayHead"]}>
                <span>{label}</span> <b>{Number(day.day.slice(8))}</b>
              </h3>
              <div className={w["dayBody"]}>
                {day.today
                  ? week.yours.map((item) => (
                      <Link
                        key={item.id}
                        href={item.href}
                        className={w["chip"]}
                        data-tone="yours"
                      >
                        <span className={w["chipTitle"]}>{item.title}</span>{" "}
                        <span className={w["chipSub"]}>{item.sub}</span>
                      </Link>
                    ))
                  : null}
                {day.events.map((call) => (
                  <EventOnDay key={call.id} call={call} />
                ))}
                {empty && day.today && nextUp ? (
                  // A free today points at what's next, so the day still says something.
                  <Link
                    href={`/app?view=calls&call=${encodeURIComponent(nextUp.call.id)}`}
                    className={w["chip"]}
                  >
                    <span className={w["chipSub"]}>
                      Free today. Next, {nextUp.when}
                    </span>
                    <span className={w["chipTitle"]}>{nextUp.call.name}</span>
                  </Link>
                ) : empty ? (
                  <span className={w["free"]}>
                    {day.today ? "Nothing on today" : "Nothing yet"}
                  </span>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
      {week.eventCount === 0 ? (
        <p className={w["note"]}>
          No events this week.{" "}
          <Link href="/app?view=calls">See what’s coming up</Link>
        </p>
      ) : null}

      <div className={w["under"]}>
        <Section
          title="Your projects"
          count={week.projects.length}
          more={{ label: "Open the table", href: "/app?view=projects" }}
        >
          {week.projects.length === 0 ? (
            <p className={w["note"]}>
              Nothing yet. Press n to add something you made.
            </p>
          ) : (
            week.projects.map((row) => (
              <Link key={row.id} href={projectPath(row)} className={w["row"]}>
                <span className={w["lead"]}>
                  <Thumb
                    name={row.name}
                    picture={row.picture}
                    mark={row.icon}
                  />
                </span>
                <span className={w["text"]}>
                  <span className={w["title"]}>{row.name}</span>{" "}
                  {row.next.text ? (
                    <span className={w["sub"]}>{row.next.text}</span>
                  ) : null}
                </span>
                {row.product ? (
                  <span className={w["word"]} data-tone="good">
                    {row.product.word}
                  </span>
                ) : null}
              </Link>
            ))
          )}
        </Section>
        <div className={w["side"]}>
          {week.waiting.length > 0 ? (
            <Section
              title="Waiting on them"
              count={week.waiting.length}
              more={{ label: "People", href: "/app?view=people" }}
            >
              {week.waiting.map((person) => (
                <Link
                  key={person.id}
                  href={`/app?view=people&person=${encodeURIComponent(person.id)}`}
                  className={w["row"]}
                >
                  <span className={w["lead"]}>
                    <Face person={person} size={28} />
                  </span>
                  <span className={w["text"]}>
                    <span className={w["title"]}>{person.name}</span>{" "}
                    <span className={w["sub"]}>{person.sub}</span>
                  </span>
                  <span className={w["word"]}>{personStatus(person).word}</span>
                </Link>
              ))}
            </Section>
          ) : null}
          {jobs && jobs.jobs.length > 0 ? (
            <Section
              title="New in Buffalo"
              more={{
                label: `All ${jobs.total.toLocaleString()} jobs`,
                href: "/jobs",
              }}
            >
              {jobs.jobs.map((job) => (
                <a
                  key={job.id}
                  href={job.url}
                  target="_blank"
                  rel="noreferrer"
                  className={w["row"]}
                >
                  <span className={w["text"]}>
                    <span className={w["title"]}>{job.title}</span>{" "}
                    <span className={w["sub"]}>
                      {[job.employer, job.place].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </a>
              ))}
            </Section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
