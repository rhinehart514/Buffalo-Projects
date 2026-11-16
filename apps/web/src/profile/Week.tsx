"use client";

import { AnimatePresence, m } from "motion/react";
import { useSearchParams } from "next/navigation";
import { Link } from "next-view-transitions";
import { useEffect, useRef, type ReactNode } from "react";

import { useInterestMatches, useNewJobs } from "./jobsFeed";
import { CallSheet } from "./Lists";
import { personStatus } from "./listsModel";
import { CoverImage, Face, Icon, Move, Thumb } from "./parts";
import { eventHref, projectPath } from "./paths";
import { RadarGround } from "./radar/RadarGround";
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

const MONTH = new Intl.DateTimeFormat("en-US", {
  month: "long",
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
 * Where the band says a week or a month turns. A month wins over a week that
 * turns within three days of it, so two labels never sit on top of each other.
 */
function turnsOf(days: readonly string[]): (string | null)[] {
  const raw = days.map((day, index) => {
    const date = new Date(`${day}T12:00:00Z`);
    if (day.endsWith("-01")) {
      return { kind: "month" as const, text: MONTH.format(date) };
    }
    if (index > 0 && date.getUTCDay() === 1) {
      return {
        kind: "week" as const,
        text: index < 7 ? "Next week" : `Week of ${LATER.format(date)}`,
      };
    }
    return null;
  });
  return raw.map((turn, index) => {
    if (!turn) {
      return null;
    }
    const crowded =
      turn.kind === "week" &&
      raw.some(
        (other, at) =>
          other?.kind === "month" && Math.abs(at - index) <= 3 && at !== index,
      );
    return crowded ? null : turn.text;
  });
}

/**
 * This week, the home: one band of days from today through the last event
 * ahead, so where a thing sits says when it happens. Today is a column of
 * light holding what's waiting on you; events sit on their day, the ones
 * you're going to leading with their picture. What isn't on a day (your
 * projects, who has your work, what's new in Buffalo) sits underneath. On a
 * phone the band is an agenda.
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
  // The sheet takes focus when it opens and hands it back to the event that
  // opened it when it closes, so the keyboard never gets lost behind it.
  const sheet = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const openedId = opened?.id;
  useEffect(() => {
    if (openedId) {
      if (!opener.current && document.activeElement instanceof HTMLElement) {
        opener.current = document.activeElement;
      }
      sheet.current?.focus({ preventScroll: true });
      return;
    }
    const back = opener.current;
    opener.current = null;
    if (back?.isConnected) {
      back.focus({ preventScroll: true });
    }
  }, [openedId]);
  const jobs = useNewJobs();
  const asked = useInterestMatches();
  const nextDay = week.band.find((day) => !day.today && day.events.length > 0);
  const nextCall = nextDay?.events[0];
  const nextUp =
    nextDay && nextCall
      ? {
          call: nextCall,
          when: WEEKDAY_LONG.format(new Date(`${nextDay.day}T12:00:00Z`)),
        }
      : null;
  const band = useRef<HTMLOListElement>(null);
  const turns = turnsOf(week.band.map((day) => day.day));
  return (
    <div className={w["page"]} data-open={opened ? "true" : undefined}>
      <div className={w["main"]}>
        <div className={w["bandWrap"]}>
          <div className={w["bandTools"]}>
            <Move
              tone="quiet"
              size="small"
              aria-label="Earlier days"
              onClick={() =>
                band.current?.scrollBy({ left: -560, behavior: "smooth" })
              }
            >
              <Icon name="chevronLeft" size={14} />
            </Move>
            <Move
              tone="quiet"
              size="small"
              aria-label="Later days"
              onClick={() =>
                band.current?.scrollBy({ left: 560, behavior: "smooth" })
              }
            >
              <Icon name="chevronRight" size={14} />
            </Move>
          </div>
          <ol
            ref={band}
            className={w["band"]}
            aria-label="Today and the weeks ahead"
          >
            {week.band.map((day, index) => {
              const date = new Date(`${day.day}T12:00:00Z`);
              const label = day.today ? "Today" : WEEKDAY.format(date);
              const empty =
                day.events.length === 0 &&
                !(day.today && week.yours.length > 0);
              const turn = turns[index];
              return (
                <li
                  key={day.day}
                  className={w["bday"]}
                  data-today={day.today ? "true" : undefined}
                  data-empty={empty && !day.today ? "true" : undefined}
                  data-turn={turn ? "true" : undefined}
                  aria-label={`${label} ${Number(day.day.slice(8))}`}
                >
                  {turn ? <span className={w["turn"]}>{turn}</span> : null}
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
                    {empty && day.today ? (
                      <div className={w["freeToday"]}>
                        <p className={w["freeWord"]}>Free today</p>
                        {nextUp ? (
                          <span className={w["chipSub"]}>
                            Next, {nextUp.when}: {nextUp.call.name}
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                  {day.today ? (
                    // What is left of today's column is a window on the lake.
                    <div className={w["radar"]}>
                      <RadarGround />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </div>
        {week.eventCount === 0 && week.later.length === 0 ? (
          <p className={w["note"]}>No events in the next weeks yet.</p>
        ) : null}

        <div className={w["under"]}>
          <Section
            title="Your projects"
            count={week.projects.length}
            more={{ label: "All projects", href: "/app?view=projects" }}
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
            {asked.length > 0 ? (
              <Section title="You asked to hear about these">
                {asked.map((match) => (
                  <Link
                    key={`${match.interestKey}:${match.id}`}
                    href={match.path}
                    className={w["row"]}
                  >
                    <span className={w["text"]}>
                      <span className={w["title"]}>{match.title}</span>{" "}
                      <span className={w["sub"]}>
                        {[match.organization, ...match.details]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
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
                    <span className={w["lead"]}>
                      <Thumb name={job.employer || job.title} mark={job.mark} />
                    </span>
                    <span className={w["text"]}>
                      <span className={w["title"]}>{job.title}</span>{" "}
                      <span className={w["sub"]}>
                        {[job.employer, job.place, job.pay]
                          .filter(Boolean)
                          .join(" · ")}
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
            ref={sheet}
            tabIndex={-1}
            role="dialog"
            aria-modal="false"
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
