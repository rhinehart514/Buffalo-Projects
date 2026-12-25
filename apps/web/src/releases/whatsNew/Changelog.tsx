import styles from "./Changelog.module.css";
import {
  byDay,
  missedDays,
  shipLog,
  shippedStreak,
  stampParts,
  streakWeeks,
} from "./log";

import { Link } from "@/components/common/Link";
import { ReadPage } from "@/components/patterns/ReadPage";
import { counted } from "@/lib/counted";
import { RELEASES_PATH } from "@/releases/releases";

const LONG = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const SHORT = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const at = (day: string) => new Date(`${day}T12:00:00Z`);

/**
 * /changelog (canvas: daily shipping, options C over B): the streak field as
 * the page's header, then every live change, newest first. One log feeds it.
 */
export function Changelog({ today }: { today: string }) {
  const log = shipLog(today);
  const streak = shippedStreak(log, today);
  const weeks = streakWeeks(log, today);
  const latest = byDay(log)[0];
  const missed = missedDays(log, today);
  return (
    <ReadPage>
      <div className={styles["page"]}>
        <section className={styles["streak"]} aria-labelledby="streak-title">
          <div className={styles["streakHead"]}>
            <div className={styles["streakCount"]}>
              <h1 id="streak-title" className={styles["streakTitle"]}>
                {streak.days
                  ? `${counted(streak.days, "day")} in a row`
                  : "What’s new"}
              </h1>
              {streak.since ? (
                <p className={styles["mono"]}>
                  SINCE {LONG.format(at(streak.since)).toUpperCase()} ·{" "}
                  {counted(streak.changes, "CHANGE", "CHANGES")}
                </p>
              ) : null}
            </div>
            {streak.shippedToday ? (
              <span className={styles["today"]}>TODAY ✓</span>
            ) : null}
          </div>
          <div
            className={styles["grid"]}
            role="img"
            // The grid scrolls sideways on a phone; focusable so keys can scroll it.
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
            tabIndex={0}
            aria-label={`${log.length} changes over the last 28 weeks`}
          >
            {weeks.map((week) => (
              <div key={week[0]?.date} className={styles["week"]}>
                {week.map((cell) => (
                  <span
                    key={cell.date}
                    className={styles["day"]}
                    data-level={cell.level}
                    data-today={cell.date === today || undefined}
                    data-future={cell.future || undefined}
                  />
                ))}
              </div>
            ))}
          </div>
          {latest ? (
            <p className={styles["latest"]}>
              <span className={styles["mono"]} data-ink>
                {SHORT.format(at(latest.date)).replace(",", "").toUpperCase()}
              </span>
              <span>
                {latest.entries
                  .slice(0, 2)
                  .map((entry) => entry.title)
                  .join(" · ")}
                {latest.entries.length > 2
                  ? ` · ${latest.entries.length - 2} more`
                  : ""}
              </span>
            </p>
          ) : null}
        </section>

        <section className={styles["ledger"]} aria-label="Every change">
          <ol className={styles["rows"]}>
            {log.map((entry, index) => {
              const stamp = stampParts(entry.date);
              return (
                <li
                  key={entry.key}
                  id={entry.href.split("#")[1]}
                  className={styles["row"]}
                  data-first={index === 0 || undefined}
                >
                  <span className={styles["stamp"]}>
                    <span className={styles["stampDay"]}>{stamp.day}</span>
                    <span className={styles["stampMonth"]}>{stamp.month}</span>
                  </span>
                  <span className={styles["rowTitle"]}>{entry.title}</span>
                  <span className={styles["pill"]}>{entry.area}</span>
                </li>
              );
            })}
          </ol>
          <div className={styles["ledgerFoot"]}>
            <span className={styles["mono"]}>
              {streak.days ? `${counted(streak.days, "DAY", "DAYS")} · ` : null}
              {missed} MISSED
            </span>
            <Link href={RELEASES_PATH} className={styles["full"]}>
              Full log →
            </Link>
          </div>
        </section>
      </div>
    </ReadPage>
  );
}
