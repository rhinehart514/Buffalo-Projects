"use client";

import styles from "./EventWeek.module.css";
import { DayPiles, type WeekBrowsing, WeekItems } from "./WeekCards";

import type { ShownWeek } from "@/events/weekShown";
import { itemStart } from "@/events/weekView";
import { formatClock } from "@/time/buffaloDate";

/** Desktop: the days side by side, every event at its hour. */
export function WeekGrid({
  shown,
  today,
  nowMinutes,
  browsing,
}: {
  shown: ShownWeek;
  today: string;
  /** Minutes past midnight, when the reader's day is one of these. */
  nowMinutes: number | null;
  browsing: WeekBrowsing;
}) {
  const { days, spanning, period } = shown;
  const nowHour = nowMinutes === null ? null : Math.floor(nowMinutes / 60);
  // The hour it is now always has a row, so today shows where now falls.
  const hours = [
    ...new Set([
      ...(nowHour === null ? [] : [nowHour]),
      ...days.flatMap((day) => [...day.hours.keys()]),
    ]),
  ].sort((a, b) => a - b);
  return (
    <div className={styles["scroller"]}>
      <div
        className={styles["week"]}
        aria-label={`Events ${period}, by day and hour`}
        role="region"
      >
        <div className={styles["row"]} data-head="">
          <span className={styles["ruler"]} />
          {days.map(({ day, count }) => (
            <div
              key={day.date}
              className={styles["dayHead"]}
              data-day-head=""
              data-today={day.date === today ? "" : undefined}
              aria-label={`${day.label}, ${count} events`}
            >
              <span className={styles["weekday"]}>
                {day.date === today ? "Today" : day.weekday}
              </span>
              <b>{day.day}</b>
              <span className={styles["count"]}>{count}</span>
            </div>
          ))}
        </div>

        {spanning.length > 0 ? (
          <div className={styles["running"]}>
            <span className={styles["label"]}>On several days</span>
            <ul
              className={styles["runs"]}
              aria-label={`${spanning.length} events on several days, each listed once`}
            >
              {spanning.map(({ card, when }) => (
                <li key={card.key}>
                  <a
                    href={card.path}
                    className={styles["run"]}
                    data-selected={
                      browsing.selected === card.key ? "" : undefined
                    }
                    onClick={browsing.onSelect(card.key)}
                  >
                    <b>{card.name}</b>
                    <span>
                      {card.host} · {when}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {days.some((day) => day.allDay.length + day.piles.length > 0) ? (
          <div className={styles["row"]}>
            <span className={styles["ruler"]}>All day</span>
            {days.map(({ day, allDay, piles }) => (
              <div
                key={day.date}
                className={styles["cell"]}
                data-today={day.date === today ? "" : undefined}
              >
                <WeekItems items={allDay} browsing={browsing} />
                <DayPiles date={day.date} piles={piles} browsing={browsing} />
              </div>
            ))}
          </div>
        ) : null}

        {hours.map((hour) => (
          <div key={hour} className={styles["row"]}>
            <span className={styles["ruler"]}>
              {formatClock(hour * 60, "6 PM")}
            </span>
            {days.map(({ day, hours: byHour }) => {
              const items = byHour.get(hour) ?? [];
              return (
                <div
                  key={day.date}
                  className={styles["cell"]}
                  data-today={day.date === today ? "" : undefined}
                >
                  {nowMinutes !== null &&
                  nowHour === hour &&
                  day.date === today ? (
                    <>
                      <WeekItems
                        items={items.filter(
                          (item) => itemStart(item) < nowMinutes,
                        )}
                        browsing={browsing}
                      />
                      <div className={styles["now"]} aria-hidden="true">
                        <span>Now {formatClock(nowMinutes, "6 PM")}</span>
                      </div>
                      <WeekItems
                        items={items.filter(
                          (item) => itemStart(item) >= nowMinutes,
                        )}
                        browsing={browsing}
                      />
                    </>
                  ) : (
                    <WeekItems items={items} browsing={browsing} />
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
