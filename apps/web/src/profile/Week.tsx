"use client";

import { AnimatePresence, m } from "motion/react";
import { useSearchParams } from "next/navigation";
import { Link } from "next-view-transitions";
import { useEffect, type CSSProperties, type ReactNode } from "react";

import { useNewJobs } from "./jobsFeed";
import { CallSheet } from "./Lists";
import { personStatus } from "./listsModel";
import { CoverImage, Face, Icon, Thumb } from "./parts";
import { eventHref, projectPath } from "./paths";
import type { CallRow, TableModel } from "./tableModel";
import type { ProfileActions } from "./useProfile";
import w from "./Week.module.css";
import { composeWeek } from "./weekModel";

const WEEKDAY = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  timeZone: "UTC",
});

const LATER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

const WEEKDAY_LONG = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  timeZone: "UTC",
});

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

function EventOnDay({ call, selected }: { call: CallRow; selected: boolean }) {
  const host = call.from.split(" · ")[0] ?? call.from;
  const place = call.place?.split(",")[0]?.trim();
  return (
    <Link
      href={eventHref(call.id)}
      scroll={false}
      className={w["chip"]}
      data-going={call.going ? "true" : undefined}
      aria-current={selected ? "true" : undefined}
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
export function WeekView({
  model,
  actions,
}: {
  model: TableModel;
  actions: ProfileActions;
}) {
  const week = composeWeek(model);
  const params = useSearchParams();
  // An event opens on a sheet over the days; /app?event=<id> names it (and the
  // old /app?view=calls&call=<id> still does).
  const eventId = params.get("event") ?? params.get("call");
  const opened = eventId
    ? model.calls.find((call) => call.id === eventId)
    : undefined;
  useEffect(() => {
    if (!opened) {
      return undefined;
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        window.history.pushState(null, "", "/app");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [opened]);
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
  // Room follows what's on: today is widest, an empty day folds to its date.
  const columns = week.days
    .map((day) => {
      if (day.today) {
        return opened ? "minmax(0, 1fr)" : "minmax(0, 1.6fr)";
      }
      return day.events.length > 0 ? "minmax(0, 1fr)" : "minmax(0, 0.45fr)";
    })
    .join(" ");
  return (
    <div className={w["page"]} data-open={opened ? "true" : undefined}>
      <div className={w["main"]}>
        <ol
          className={w["days"]}
          aria-label="The next seven days"
          style={{ "--week-columns": columns } as CSSProperties}
        >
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
                    <EventOnDay
                      key={call.id}
                      call={call}
                      selected={call.id === opened?.id}
                    />
                  ))}
                  {empty && day.today && nextUp ? (
                    // A free today points at what's next, so the day still says something.
                    <div className={w["freeToday"]}>
                      <p className={w["freeWord"]}>Free today</p>
                      <Link
                        href={eventHref(nextUp.call.id)}
                        scroll={false}
                        className={w["chip"]}
                        data-next="true"
                      >
                        <span className={w["chipSub"]}>
                          Next, {nextUp.when}
                        </span>
                        <span className={w["chipTitle"]}>
                          {nextUp.call.name}
                        </span>
                      </Link>
                    </div>
                  ) : empty && day.today ? (
                    <p className={w["freeWord"]}>Free today</p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
        {week.later.length > 0 ? (
          <Section title="Later" count={week.later.length}>
            {week.later.map((call) => (
              <Link
                key={call.id}
                href={eventHref(call.id)}
                scroll={false}
                className={w["row"]}
              >
                <span className={w["lead"]}>
                  <span className={w["when"]}>
                    {LATER.format(new Date(`${call.closes ?? ""}T12:00:00Z`))}
                  </span>
                </span>
                <span className={w["text"]}>
                  <span className={w["title"]}>{call.name}</span>{" "}
                  <span className={w["sub"]}>{call.from.split(" · ")[0]}</span>
                </span>
                {call.going ? (
                  <span className={w["word"]} data-tone="good">
                    Going
                  </span>
                ) : null}
              </Link>
            ))}
          </Section>
        ) : week.eventCount === 0 ? (
          <p className={w["note"]}>No events in the next weeks yet.</p>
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
                    <span className={w["word"]}>{row.product.word}</span>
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
                    <span className={w["word"]}>
                      {personStatus(person).word}
                    </span>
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
      <AnimatePresence>
        {opened ? (
          <m.aside
            key={opened.id}
            className={w["sheet"]}
            aria-label={opened.name}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 16, transition: { duration: 0.14 } }}
            transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <Link
              href="/app"
              scroll={false}
              className={w["close"]}
              aria-label="Close"
            >
              <Icon name="x" size={16} />
            </Link>
            <CallSheet call={opened} model={model} actions={actions} />
          </m.aside>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
