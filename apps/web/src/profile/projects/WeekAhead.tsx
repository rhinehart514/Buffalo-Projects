import type { CSSProperties, ReactNode } from "react";

import styles from "./WeekAhead.module.css";

import { Link } from "@/components/common/Link";
import { Briefcase, CalendarDots, CurrencyDollar } from "@/icons";
import { aheadDay, type AroundItem } from "@/listings/item";
import { addDays, formatBuffaloDate, weekStart } from "@/time/buffaloDate";

/*
 * What is coming up, a column a week from this one: home's "Next up for
 * builders" and a project's "Ahead" are the same picture. A card opens its
 * own page; the one move beside it (add, take off) is the caller's.
 */

const ICON = {
  event: CalendarDots,
  funding: CurrencyDollar,
  job: Briefcase,
} as const;

export interface AheadItem extends AroundItem {
  /** Something changed about it since it was added: the one line in blue. */
  readonly news?: string | null | undefined;
  /** That we can't check it now, in grey: nothing is known to have changed. */
  readonly unsure?: string | null | undefined;
  /** What is known of it for this project, in grey under its facts. */
  readonly note?: string | null | undefined;
}

/**
 * "Tue, Jan 5" for a day to be somewhere; "Closes Jan 15" for a deadline;
 * "Opens Jan 11" for a program that isn't taking applications yet.
 */
const whenOf = (item: AheadItem, day: string) =>
  item.kind === "event"
    ? formatBuffaloDate(day, {
        weekday: "short",
        month: "short",
        year: undefined,
      })
    : `${item.opensAt ? "Opens" : "Closes"} ${formatBuffaloDate(day, { month: "short", year: undefined })}`;

/** "Closes Jan 15 · Up to $5,000", "ACV Auctions": when, then what it states. */
function facts(item: AheadItem): string {
  const day = aheadDay(item);
  const when = day ? whenOf(item, day) : null;
  return (
    item.kind === "job"
      ? [item.organization, when]
      : [when, item.detail ?? (when ? null : item.organization)]
  )
    .filter(Boolean)
    .join(" · ");
}

function Card({
  item,
  end,
  quiet,
}: {
  item: AheadItem;
  end: ReactNode;
  quiet: boolean;
}) {
  const Glyph = ICON[item.kind];
  return (
    <li className={styles["card"]}>
      <Link href={item.path} className={styles["open"]}>
        <span className={styles["tile"]}>
          {item.mark ? (
            // A cached logo on our origin, drawn at 28px.
            <img src={item.mark} alt="" loading="lazy" />
          ) : (
            <Glyph size={16} aria-hidden="true" />
          )}
        </span>
        <span className={styles["text"]}>
          <span className={styles["title"]}>{item.title}</span>
          <span className={styles["facts"]}>{facts(item)}</span>
          {item.note ? (
            <span className={styles["facts"]}>{item.note}</span>
          ) : null}
          {item.unsure ? (
            <span className={styles["facts"]}>{item.unsure}</span>
          ) : null}
          {item.news ? (
            <span className={styles["news"]}>{item.news}</span>
          ) : null}
        </span>
      </Link>
      {end ? (
        <span className={styles["end"]} data-quiet={quiet ? "" : undefined}>
          {end}
        </span>
      ) : null}
    </li>
  );
}

export function WeekAhead({
  label,
  today,
  weeks,
  items,
  perWeek = Infinity,
  more,
  first = null,
  end,
  quietEnd = false,
}: {
  /** What the weeks hold, for assistive tech. */
  label: string;
  /** Buffalo's day, YYYY-MM-DD. */
  today: string;
  weeks: number;
  /** Soonest first; undated ones and ones past the last week stand at the end. */
  items: readonly AheadItem[];
  /** At most this many cards a week; `more` links the rest of that week. */
  perWeek?: number;
  /** Where the rest of the week starting on this day is listed. */
  more?: (start: string) => string;
  /** Cards that come before this week's own: what waits on you. */
  first?: ReactNode;
  end?: (item: AheadItem) => ReactNode;
  /** The move shows on hover or focus where there is a pointer: taking off, not adding. */
  quietEnd?: boolean;
}) {
  const monday = weekStart(today);
  const starts = Array.from({ length: weeks }, (_, i) =>
    addDays(monday, i * 7),
  );
  const last = addDays(monday, weeks * 7);
  const dated = items.map((item) => ({ item, day: aheadDay(item) }));
  const later = dated.filter(({ day }) => !day || day >= last);
  const columns = [
    ...starts.map((start, i) => ({
      key: start,
      name:
        i === 0
          ? "This week"
          : formatBuffaloDate(start, { month: "short", year: undefined }),
      items: dated.filter(
        ({ day }) =>
          day && day < addDays(start, 7) && (i === 0 || day >= start),
      ),
    })),
    ...(later.length
      ? [
          {
            key: "later",
            name: later.some(({ day }) => day) ? "Later" : "Any time",
            items: later,
          },
        ]
      : []),
  ];
  return (
    <ol
      className={styles["weeks"]}
      style={{ "--weeks": columns.length } as CSSProperties}
      aria-label={label}
    >
      {columns.map((column, i) => {
        const over = column.items.length - perWeek;
        const lead = i === 0 ? first : null;
        return (
          <li
            key={column.key}
            className={styles["week"]}
            data-now={i === 0 ? "" : undefined}
            data-empty={column.items.length || lead ? undefined : ""}
          >
            <p className={styles["when"]}>{column.name}</p>
            <ul className={styles["cards"]}>
              {lead}
              {column.items.slice(0, perWeek).map(({ item }) => (
                <Card
                  key={item.path}
                  item={item}
                  end={end?.(item) ?? null}
                  quiet={quietEnd}
                />
              ))}
            </ul>
            {over > 0 && more ? (
              <Link href={more(column.key)} className={styles["more"]}>
                {over} more
              </Link>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

/** A card that isn't a listing: work waiting on you, with its one move. */
export function AheadAsk({
  title,
  facts: said,
  move,
}: {
  title: string;
  facts: string;
  move: ReactNode;
}) {
  return (
    <li className={styles["card"]} data-ask="">
      <span className={styles["text"]}>
        <span className={styles["title"]}>{title}</span>
        <span className={styles["facts"]}>{said}</span>
      </span>
      {move}
    </li>
  );
}
