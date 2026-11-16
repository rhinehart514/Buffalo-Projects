"use client";

import type { CSSProperties } from "react";

import { plural } from "./modelShared";
import { Face } from "./parts";
import b from "./ProjectBold.module.css";
import type { Opener, PersonRef } from "./tableModel";

const DAY_MS = 86_400_000;
const MONTH_DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});

/** Who opened it on one day, and how many times each. */
interface DayOpens {
  readonly people: readonly { person: PersonRef; count: number }[];
}

/** Places every open on its day, counting back from now. Pure. */
export function opensByDay(
  openers: readonly Opener[],
  days: number,
  nowMs: number,
): DayOpens[] {
  const lanes = Array.from(
    { length: days },
    () => new Map<string, { person: PersonRef; count: number }>(),
  );
  for (const opener of openers) {
    for (const time of opener.times) {
      const back = Math.floor((nowMs - Date.parse(time)) / DAY_MS);
      const lane = lanes[days - 1 - back];
      if (back < 0 || !lane) {
        continue;
      }
      const key = opener.person.name;
      const seen = lane.get(key);
      lane.set(key, { person: opener.person, count: (seen?.count ?? 0) + 1 });
    }
  }
  return lanes.map((lane) => ({ people: [...lane.values()] }));
}

/**
 * Opened it, as people on a line of days: every open is a face on the day it
 * happened, stacked when several land together. Who, when and how many in one
 * picture; the people sent it who haven't looked yet wait at the end. The
 * project page draws it only once someone was sent it or opened it.
 */
export function OpensTimeline({
  openers,
  waiting,
  days,
  nowMs,
}: {
  openers: readonly Opener[];
  waiting: readonly PersonRef[];
  days: number;
  nowMs: number;
}) {
  const lanes = opensByDay(openers, days, nowMs);
  const total = openers.reduce((sum, opener) => sum + opener.times.length, 0);
  const marks = lanes
    .map((_, index) => index)
    .filter((index) => index < days - 4 && (days - 1 - index) % 7 === 0);
  return (
    <section className={b["opened"]} aria-label="Who opened it">
      <div className={b["openedHead"]}>
        <h2>Who opened it</h2>
        <span>
          {total > 0
            ? `${total} ${plural(total, "open")} in ${days} ${plural(days, "day")}`
            : `Sent to ${waiting.length}, not opened yet`}
        </span>
      </div>
      {total === 0 ? null : (
        <>
          <ol
            className={b["lane"]}
            style={{ "--days": days } as CSSProperties}
            aria-label={`Opens per day for ${days} days`}
          >
            {lanes.map((lane, index) => {
              const date = new Date(nowMs - (days - 1 - index) * DAY_MS);
              return (
                <li
                  key={index}
                  data-today={index === days - 1 ? "" : undefined}
                  data-empty={lane.people.length === 0 ? "" : undefined}
                  aria-label={`${MONTH_DAY.format(date)}: ${
                    lane.people.length === 0
                      ? "no opens"
                      : lane.people
                          .map(
                            ({ person, count }) =>
                              `${person.name} ${count} ${plural(count, "open")}`,
                          )
                          .join(", ")
                  }`}
                >
                  {lane.people.map(({ person, count }, at) => (
                    <span
                      key={person.name}
                      className={b["laneFace"]}
                      style={{ "--at": at } as CSSProperties}
                      title={`${person.name}: ${count} ${plural(count, "open")}, ${MONTH_DAY.format(date)}`}
                    >
                      <Face person={person} size={22} />
                      {count > 1 ? <i>{count}</i> : null}
                    </span>
                  ))}
                </li>
              );
            })}
          </ol>
          <div className={b["laneAxis"]} aria-hidden>
            {marks.map((index) => (
              <span
                key={index}
                style={{ left: `${((index + 0.5) / days) * 100}%` }}
              >
                {MONTH_DAY.format(
                  new Date(nowMs - (days - 1 - index) * DAY_MS),
                )}
              </span>
            ))}
            <span data-today="">today</span>
          </div>
        </>
      )}
      {openers.length > 0 || waiting.length > 0 ? (
        <ul className={b["who"]}>
          {openers.map((opener, index) => (
            <li key={`${opener.person.name}:${index}`}>
              <Face person={opener.person} size={22} ring={opener.fresh} />
              <b>{opener.person.name}</b>
              <span>
                {opener.opens} {plural(opener.opens, "open")} ·{" "}
                {MONTH_DAY.format(new Date(opener.at))}
              </span>
            </li>
          ))}
          {waiting.map((person, index) => (
            <li key={`${person.name}:${index}`} data-waiting="">
              <Face person={person} size={22} />
              <b>{person.name}</b>
              <span>not yet</span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
