"use client";

import styles from "./EventWeek.module.css";
import { DayPiles, type WeekBrowsing, WeekCard, WeekItems } from "./WeekCards";

import { Button } from "@/components/ui/Button";
import { openingDay, type ShownWeek } from "@/events/weekShown";
import { formatClock } from "@/time/buffaloDate";

/** Phone: one day at a time, with the days as a strip. */
export function WeekDayList({
  shown,
  today,
  dayParam,
  onDay,
  browsing,
}: {
  shown: ShownWeek;
  today: string;
  dayParam: string | null;
  /** The day tapped; null for the one the page opens on. */
  onDay: (date: string | null) => void;
  browsing: WeekBrowsing;
}) {
  const { days, period, filtered } = shown;
  const {
    day: current,
    allDay,
    piles,
    hours,
    count,
  } = openingDay(days, dayParam, today);
  const opensOn = openingDay(days, null, today).day.date;
  const spanning = shown.spanningOn(current.date);
  return (
    <div className={styles["phone"]}>
      {days.length > 1 ? (
        <nav className={styles["strip"]} aria-label={`Days ${period}`}>
          {days.map(({ day, count }) => (
            <Button
              variant="surface"
              key={day.date}
              type="button"
              className={styles["stripDay"]}
              aria-pressed={day.date === current.date}
              onClick={() => onDay(day.date === opensOn ? null : day.date)}
            >
              <span>{day.date === today ? "Today" : day.weekday}</span>
              <b>{day.day}</b>
              <span className={styles["count"]}>{count}</span>
            </Button>
          ))}
        </nav>
      ) : null}
      <h2 className={styles["phoneDay"]}>{current.label}</h2>
      <ol className={styles["list"]}>
        {allDay.length + piles.length > 0 ? (
          <li className={styles["listRow"]}>
            <span className={styles["listTime"]}>All day</span>
            <div className={styles["listItems"]}>
              <WeekItems items={allDay} browsing={browsing} />
              <DayPiles date={current.date} piles={piles} browsing={browsing} />
            </div>
          </li>
        ) : null}
        {[...hours].map(([hour, items]) => (
          <li key={hour} className={styles["listRow"]}>
            <span className={styles["listTime"]}>
              {formatClock(hour * 60, "6 PM")}
            </span>
            <div className={styles["listItems"]}>
              <WeekItems items={items} browsing={browsing} />
            </div>
          </li>
        ))}
        {/* What runs all week goes under the day's own events, so a phone
          opens on what happens today, not the same library programs every
          day. */}
        {spanning.length > 0 ? (
          <li className={styles["listRow"]}>
            <span className={styles["listTime"]}>Several days</span>
            <div className={styles["listItems"]}>
              {spanning.map(({ card, when }) => (
                <WeekCard key={card.key} card={card} note={when} />
              ))}
            </div>
          </li>
        ) : null}
      </ol>
      {count === 0 ? (
        <p className={styles["empty"]}>
          Nothing {filtered ? "that matches " : ""}on{" "}
          {current.label.split(",")[0]}.
        </p>
      ) : null}
    </div>
  );
}
