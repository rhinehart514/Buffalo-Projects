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

function dayLabel(daysFromToday: number, nowMs: number): string {
  if (daysFromToday === 0) {
    return "today";
  }
  return new Date(nowMs + daysFromToday * 86_400_000)
    .toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "America/New_York",
    })
    .toLowerCase();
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
        <span role="columnheader" className={styles["trackLabel"]} />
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
            <span className={styles["trackName"]}>
              <span className={styles["trackWide"]}>Coming up in </span>Buffalo
            </span>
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
            {model.ahead.map((event) => (
              <Link
                key={event.id}
                href={event.href}
                className={styles["trackEvent"]}
                style={column(event.days)}
                title={`${event.name} · ${event.host} · ${dayLabel(event.days, model.nowMs)}`}
              >
                {event.image ? (
                  <img src={event.image} alt="" />
                ) : (
                  <span aria-hidden />
                )}
                <span className={styles["srOnly"]}>
                  {event.name}, {dayLabel(event.days, model.nowMs)}
                </span>
              </Link>
            ))}
          </span>
        </div>
      ) : null}
      {rows.map((row) => {
        const past = row.opensDaily.slice(-(TRACK_DAYS + 1));
        const most = Math.max(1, ...past);
        const quiet =
          past.every((count) => count === 0) && !row.needsYou && !row.work;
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
                  <Link href={projectPath(row)} className={styles["trackName"]}>
                    {row.name}
                  </Link>
                ) : (
                  <span className={styles["trackName"]}>{row.name}</span>
                )}
                <span className={styles["word"]} data-tone={row.sharing.tone}>
                  {row.owner ? `${row.owner.name}’s · ` : ""}
                  {row.sharing.word}
                </span>
              </span>
            </span>
            <span role="cell" className={styles["trackDays"]}>
              <span
                className={styles["trackToday"]}
                style={column(0)}
                aria-hidden
              />
              {past.map((count, index) => {
                const back = past.length - 1 - index;
                return (
                  <span
                    key={back}
                    className={styles["trackBar"]}
                    data-today={back === 0 ? "true" : undefined}
                    data-zero={count === 0 ? "true" : undefined}
                    style={{
                      ...column(-back),
                      height:
                        count === 0
                          ? 2
                          : Math.max(4, Math.round((count / most) * 36)),
                    }}
                    title={`${count} ${count === 1 ? "open" : "opens"}`}
                  />
                );
              })}
              {row.openedOn.slice(0, 6).map(({ person, back }) => (
                <span
                  key={`${person.name}-${back}`}
                  className={styles["trackFace"]}
                  style={column(-back)}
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
                  title={
                    row.work.state === "failed"
                      ? `Your agent stopped: ${row.work.title}`
                      : row.work.state === "claimed"
                        ? `${row.work.by ?? "Your agent"} is on it: ${row.work.title}`
                        : `Queued for your agent: ${row.work.title}`
                  }
                >
                  <span />
                  <span />
                  <span />
                </span>
              ) : null}
              {row.needsYou ? (
                <span
                  className={styles["trackMove"]}
                  style={column(0)}
                  title={row.next.text}
                  aria-label={`Your move: ${row.next.text}`}
                />
              ) : null}
            </span>
          </div>
        );
      })}
    </div>
  );
}
