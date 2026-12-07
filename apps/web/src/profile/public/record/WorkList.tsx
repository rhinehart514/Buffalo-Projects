import type { ReactNode } from "react";

import styles from "./Record.module.css";
import { whenWords, type Activity, type WorkRow } from "./recordView";

import { Link } from "@/components/common/Link";
import { DetailWord } from "@/components/patterns/Detail";
import { Icon } from "@/components/ui/Icon";
import { Thumb } from "@/components/ui/Thumb";

/** Stages a visitor can reach: the work is out in the world. */
const OUT = /^(Live|Used|Paid)/u;

function hostOf(href: string): string {
  return href.replace(/^https?:\/\/(www\.)?/u, "").replace(/\/$/u, "");
}

function outside(href: string): string {
  return /^https?:\/\//u.test(href) ? href : `https://${href}`;
}

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

/** The count in words, for a screen reader and for anyone without the strip. */
export function activityWords(activity: Activity): string {
  const commits = `${activity.capped ? "Over " : ""}${plural(activity.commits, "commit", "commits")} in the last 30 days`;
  if (activity.byDay.length === 0) {
    return commits;
  }
  const days = activity.byDay.filter((count) => count > 0).length;
  return `${commits}, on ${plural(days, "day", "days")} of ${activity.byDay.length}`;
}

/**
 * Thirty days of commits as thirty bars, oldest on the left, each as tall as
 * that day's count against the busiest day. Drawn only from the daily counts
 * GitHub gave: an import that has only the total shows the total alone.
 */
export function ActivityStrip({ activity }: { activity: Activity }) {
  const max = Math.max(1, ...activity.byDay);
  return (
    <span className={styles["activity"]}>
      {activity.byDay.length > 0 ? (
        <span
          className={styles["strip"]}
          role="img"
          aria-label={activityWords(activity)}
        >
          {activity.byDay.map((count, index) => (
            <i
              key={index}
              data-on={count > 0 ? "" : undefined}
              style={
                count > 0
                  ? { height: `${Math.max(15, (count / max) * 100)}%` }
                  : undefined
              }
            />
          ))}
        </span>
      ) : null}
      <span
        className={styles["commits"]}
        aria-hidden={activity.byDay.length > 0 ? true : undefined}
      >
        <b>
          {activity.commits}
          {activity.capped ? "+" : ""}
        </b>{" "}
        {activity.commits === 1 ? "commit" : "commits"}
        {activity.byDay.length > 0 ? null : (
          <span className={styles["srOnly"]}> in the last 30 days</span>
        )}
      </span>
    </span>
  );
}

/**
 * The work as rows anyone can scan: the project's own picture, its name and
 * what it is, its Stage and its own site, what GitHub counted over the last
 * 30 days, and who says so. Owner controls sit at the row's end.
 */
export function WorkList({
  rows,
  nowMs,
  reachOf,
}: {
  rows: readonly WorkRow[];
  nowMs: number;
  /** The owner's visibility word for a row, absent for a visitor. */
  reachOf?: ((row: WorkRow) => ReactNode) | undefined;
}) {
  const anyActivity = rows.some((row) => row.activity);
  return (
    <ul
      className={styles["workRows"]}
      data-activity={anyActivity ? "" : undefined}
    >
      {rows.map((row) => {
        const when = whenWords(row.standing.at, nowMs);
        const said = [row.line, row.detail].filter(Boolean).join(" · ");
        const live = row.stage ? OUT.test(row.stage) : false;
        const external = row.href ? /^https?:/u.test(row.href) : false;
        return (
          <li key={row.id} className={styles["workRow"]}>
            <Thumb name={row.title} picture={row.picture} mark={row.mark} />
            <div className={styles["workMain"]}>
              <p className={styles["workName"]}>
                {row.href ? (
                  external ? (
                    <a
                      href={row.href}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {row.title}
                    </a>
                  ) : (
                    <Link href={row.href}>{row.title}</Link>
                  )
                ) : (
                  <span>{row.title}</span>
                )}
                {row.of ? (
                  <span className={styles["workOf"]}>
                    {row.part} {row.of}’s project
                  </span>
                ) : row.stage ? (
                  <DetailWord tone={live ? "live" : "quiet"}>
                    {row.stage}
                  </DetailWord>
                ) : null}
                {row.site ? (
                  <a
                    href={outside(row.site)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles["workSite"]}
                  >
                    {hostOf(row.site)}
                    <Icon name="out" size={12} />
                  </a>
                ) : null}
              </p>
              {said ? (
                <p className={styles["workLine"]}>
                  <span className={styles["workSaid"]}>{said}</span>
                </p>
              ) : null}
            </div>
            {anyActivity ? (
              <div className={styles["workActivity"]}>
                {row.activity ? (
                  <ActivityStrip activity={row.activity} />
                ) : null}
              </div>
            ) : null}
            <div className={styles["workMeta"]}>
              <DetailWord
                tone={row.standing.tone === "good" ? "good" : "quiet"}
              >
                {row.standing.word}
                {when ? ` ${when}` : ""}
              </DetailWord>
              {reachOf?.(row)}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
