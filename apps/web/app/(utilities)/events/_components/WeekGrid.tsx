"use client";

import styles from "./EventWeek.module.css";
import { DayPiles, type WeekBrowsing, WeekItems } from "./WeekCards";

import type { ShownWeek } from "@/events/weekShown";
import { itemStart } from "@/events/weekView";
import { formatClock } from "@/time/buffaloDate";

/** Desktop: the days side by side, each a list of what's on, soonest first. */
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
  return (
    <div className={styles["scroller"]}>
      <div
        className={styles["week"]}
        aria-label={`Events ${period}, by day`}
        role="region"
      >
        <div className={styles["row"]} data-head="">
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
            </div>
          ))}
        </div>
        <div className={styles["row"]}>
          {days.map(({ day, allDay, hours, piles }) => {
            const timed = [...hours.values()].flat();
            const isToday = nowMinutes !== null && day.date === today;
            const begun = isToday
              ? timed.filter((item) => itemStart(item) < nowMinutes)
              : [];
            return (
              <div
                key={day.date}
                className={styles["cell"]}
                data-today={day.date === today ? "" : undefined}
              >
                <WeekItems items={begun} browsing={browsing} />
                {isToday ? (
                  <div className={styles["now"]} aria-hidden="true">
                    <span>Now {formatClock(nowMinutes, "6 PM")}</span>
                  </div>
                ) : null}
                <WeekItems
                  items={timed.slice(begun.length)}
                  browsing={browsing}
                />
                <WeekItems items={allDay} browsing={browsing} />
                <DayPiles date={day.date} piles={piles} browsing={browsing} />
              </div>
            );
          })}
        </div>

        {spanning.length > 0 ? (
          <section className={styles["running"]}>
            <h2>On several days</h2>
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
                    <span>{when}</span>
                    <b>{card.name}</b>
                    <span>{card.host}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}
