"use client";

import { Link } from "next-view-transitions";
import type { CSSProperties } from "react";

import styles from "./Instrument.module.css";
import { Face, Thumb } from "./parts";
import { projectPath } from "./paths";
import { TRACK_DAYS, type ProjectRow, type TableModel } from "./tableModel";

const COLUMNS = TRACK_DAYS * 2 + 1;

/** The grid column a day lands in: two weeks back at 1, today in the middle. */
function column(daysFromToday: number): CSSProperties {
  return { gridColumn: TRACK_DAYS + 1 + daysFromToday };
}

type Ahead = TableModel["ahead"][number];

/** Events by the day they land, soonest first: one cover per day. */
function byDay(ahead: readonly Ahead[]): (readonly Ahead[])[] {
  const days = new Map<number, Ahead[]>();
  for (const event of ahead) {
    const list = days.get(event.days);
    if (list) {
      list.push(event);
    } else {
      days.set(event.days, [event]);
    }
  }
  return [...days.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, events]) => events);
}

/** The agent's step in words: what a sighted reader gets from the squares. */
function workWords(work: NonNullable<ProjectRow["work"]>): string {
  if (work.state === "failed") {
    return `Your agent stopped: ${work.title}`;
  }
  return work.state === "claimed"
    ? `${work.by ?? "Your agent"} is on it: ${work.title}`
    : `Queued for your agent: ${work.title}`;
}

/**
 * One track as a sentence: its opens, who opened it when, and your move. The
 * agent's state reads out on its own mark.
 */
function trackWords(
  row: ProjectRow,
  past: readonly number[],
  own: readonly number[],
): string {
  const opens = past.reduce((sum, count) => sum + count, 0);
  const commits = own.reduce((sum, count) => sum + count, 0);
  const parts = [
    `${opens} ${opens === 1 ? "open" : "opens"} in ${past.length} days`,
  ];
  if (commits > 0) {
    parts.push(`${commits} ${commits === 1 ? "commit" : "commits"} of yours`);
  }
  if (row.openedOn.length > 0) {
    parts.push(
      `opened by ${row.openedOn
        .map(
          ({ person, back }) =>
            `${person.name} ${back === 0 ? "today" : back === 1 ? "yesterday" : `${back} days ago`}`,
        )
        .join(", ")}`,
    );
  }
  if (row.needsYou && row.next.text) {
    parts.push(`your move: ${row.next.text}`);
  }
  return `${parts.join("; ")}.`;
}

function dayLabel(daysFromToday: number, nowMs: number): string {
  if (daysFromToday === 0) {
    return "today";
  }
  return new Date(nowMs + daysFromToday * 86_400_000).toLocaleDateString(
    "en-US",
    { month: "short", day: "numeric", timeZone: "America/New_York" },
  );
}

/**
 * Projects, where they stand: two weeks back and two ahead, one track each.
 * Who opened what sits on the day it happened; what's coming in Buffalo sits
 * on the day it lands. Today is the blue column; a blue dot is your move.
 */
export function TracksView({
  model,
  rows,
}: {
  model: TableModel;
  rows: readonly ProjectRow[];
}) {
  return (
    <div
      className={styles["tracks"]}
      role="table"
      aria-label="Your projects, two weeks back and two ahead"
      // SAFETY: a custom property is a valid style key that React's type omits.
      style={{ "--track-days": COLUMNS } as CSSProperties}
    >
      <div className={styles["trackHead"]} role="row">
        <span role="columnheader" className={styles["trackLabel"]}>
          <span className={styles["srOnly"]}>Project</span>
        </span>
        <span role="columnheader" className={styles["trackDays"]}>
          {[-TRACK_DAYS, -7, 0, 7, TRACK_DAYS].map((day) => (
            <span
              key={day}
              className={styles["trackDay"]}
              data-today={day === 0 ? "true" : undefined}
              style={column(day)}
            >
              {dayLabel(day, model.nowMs)}
            </span>
          ))}
        </span>
      </div>
      {model.ahead.length > 0 ? (
        <div className={styles["track"]} role="row" data-lane="buffalo">
          <span role="rowheader" className={styles["trackLabel"]}>
            <span className={styles["trackName"]}>Coming up</span>
            <span className={`${styles["mono"]} ${styles["trackWide"]}`}>
              {model.ahead.length} events
            </span>
          </span>
          <span role="cell" className={styles["trackDays"]}>
            <span
              className={styles["trackToday"]}
              style={column(0)}
              aria-hidden
            />
            {byDay(model.ahead).map((events) => {
              const [first] = events;
              if (!first) {
                return null;
              }
              const day = dayLabel(first.days, model.nowMs);
              const names = events.map((event) => event.name).join(", ");
              // One cover per day; a day with more than one opens Calls.
              return (
                <Link
                  key={first.id}
                  href={events.length > 1 ? "/app/calls" : first.href}
                  className={styles["trackEvent"]}
                  style={column(first.days)}
                  title={
                    events.length > 1
                      ? `${names} · ${day}`
                      : `${first.name} · ${first.host} · ${day}`
                  }
                >
                  <span className={styles["trackCover"]} aria-hidden>
                    {first.image ? <img src={first.image} alt="" /> : null}
                  </span>
                  {events.length > 1 ? (
                    <span className={styles["trackMore"]} aria-hidden>
                      +{events.length - 1}
                    </span>
                  ) : null}
                  <span className={styles["srOnly"]}>
                    {names}, {day}
                  </span>
                </Link>
              );
            })}
            {/* Too narrow for a cover a finger can hit: the count, to Calls. */}
            <Link href="/app/calls" className={styles["trackAll"]}>
              {model.ahead.length}{" "}
              {model.ahead.length === 1 ? "event" : "events"} in two weeks
            </Link>
          </span>
        </div>
      ) : null}
      {rows.map((row) => {
        const past = row.opensDaily.slice(-(TRACK_DAYS + 1));
        const most = Math.max(1, ...past);
        // The owner's own commits on the same days, today last.
        const own = past.map(
          (_, index) => row.commitsDaily.at(index - past.length) ?? 0,
        );
        const mostOwn = Math.max(1, ...own);
        const quiet =
          past.every((count) => count === 0) &&
          own.every((count) => count === 0) &&
          !row.needsYou &&
          !row.work;
        return (
          <div
            key={row.id}
            className={styles["track"]}
            role="row"
            data-quiet={quiet ? "true" : undefined}
          >
            <span role="rowheader" className={styles["trackLabel"]}>
              <Thumb name={row.name} picture={row.picture} mark={row.icon} />
              <span className={styles["trackText"]}>
                {row.projectId ? (
                  <Link
                    href={projectPath(row)}
                    className={styles["trackName"]}
                    title={row.name}
                  >
                    {row.name}
                  </Link>
                ) : (
                  <span className={styles["trackName"]} title={row.name}>
                    {row.name}
                  </span>
                )}
                <span className={styles["word"]} data-tone={row.sharing.tone}>
                  {row.owner ? `${row.owner.name}’s · ` : ""}
                  {row.sharing.word}
                </span>
              </span>
            </span>
            <span role="cell" className={styles["trackDays"]}>
              {/* The track in words, for whoever can't see the bars and faces. */}
              <span className={styles["srOnly"]}>
                {trackWords(row, past, own)}
              </span>
              <span
                className={styles["trackToday"]}
                style={column(0)}
                aria-hidden
              />
              {past.map((count, index) => {
                const back = past.length - 1 - index;
                const commits = own[index] ?? 0;
                // A day with nothing on it is one faint tick, not two.
                if (count === 0 && commits === 0) {
                  return (
                    <span
                      key={back}
                      className={styles["trackBar"]}
                      data-zero="true"
                      style={{ ...column(-back), height: 2 }}
                      aria-hidden
                    />
                  );
                }
                return (
                  <span
                    key={back}
                    className={styles["trackPair"]}
                    style={column(-back)}
                    aria-hidden
                  >
                    {commits > 0 ? (
                      <span
                        className={styles["trackBar"]}
                        data-kind="own"
                        style={{
                          height: Math.max(
                            4,
                            Math.round((commits / mostOwn) * 36),
                          ),
                        }}
                        title={`${commits} ${commits === 1 ? "commit" : "commits"} of yours`}
                      />
                    ) : null}
                    {count > 0 ? (
                      <span
                        className={styles["trackBar"]}
                        data-today={back === 0 ? "true" : undefined}
                        style={{
                          height: Math.max(4, Math.round((count / most) * 36)),
                        }}
                        title={`${count} ${count === 1 ? "open" : "opens"}`}
                      />
                    ) : null}
                  </span>
                );
              })}
              {row.openedOn.slice(0, 6).map(({ person, back }) => (
                <span
                  key={`${person.name}-${back}`}
                  className={styles["trackFace"]}
                  style={column(-back)}
                  aria-hidden
                  title={`${person.name} opened it ${back === 0 ? "today" : `${back} days ago`}`}
                >
                  <Face person={person} size={22} />
                </span>
              ))}
              {row.work ? (
                <span
                  className={styles["trackWork"]}
                  data-state={row.work.state}
                  style={column(0)}
                  role="img"
                  aria-label={workWords(row.work)}
                  title={workWords(row.work)}
                >
                  <span />
                  <span />
                  <span />
                  {/* A step that stopped says so in a word, not in red alone. */}
                  {row.work.state === "failed" ? <b>stopped</b> : null}
                </span>
              ) : null}
              {row.needsYou ? (
                <span
                  className={styles["trackMove"]}
                  style={column(0)}
                  title={row.next.text}
                  aria-hidden
                />
              ) : null}
            </span>
          </div>
        );
      })}
    </div>
  );
}
