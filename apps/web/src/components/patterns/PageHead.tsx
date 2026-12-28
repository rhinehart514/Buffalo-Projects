import type { ReactNode } from "react";

import { CheckedAgo } from "./CheckedAgo";
import styles from "./PageHead.module.css";

import { Link } from "@/components/common/Link";
import { Freshness } from "@/components/ui/Freshness";
import { cn } from "@/lib/utils";
import { BUFFALO_TIME_ZONE } from "@/time/buffaloDate";

export interface PageCrumb {
  readonly label: string;
  /** Without one the step is named but not linked. */
  readonly href?: string | undefined;
}

/** A picture on a page's cover: a list's own figures as columns of dots. */
export interface PageSkyline {
  /** One number per column, in order: jobs per pay step, events per day. */
  readonly values: readonly number[];
  /** What the columns are, for assistive tech: "Events per day". */
  readonly label: string;
}

/**
 * The top of every page: its trail, its name and what it is, on the night.
 * What the page holds follows it on a `PageSheet`. Everything placed here
 * reads the night's own roles (`data-ground="night"`), so a stamp, a button
 * or a figure needs no second look for it.
 */
export function PageCover({
  crumbs = [],
  actions = null,
  eyebrow = null,
  title = null,
  beside = null,
  summary = null,
  stamp = null,
  figures = [],
  filters = null,
  picture = null,
  skyline = null,
  size = "page",
  children = null,
}: {
  /** The steps above this page, outermost first. */
  crumbs?: readonly PageCrumb[];
  /** Quiet links or one button, level with the trail; under the words on a phone. */
  actions?: ReactNode;
  /** A word or two above the name: the kind of page. */
  eyebrow?: ReactNode;
  /** The page's one h1. */
  title?: ReactNode;
  /** One small control right after the title, such as who can see it. */
  beside?: ReactNode;
  /** One line under the title. */
  summary?: ReactNode;
  /** Who said what this page lists and when we last checked. */
  stamp?: SourceStampProps | null;
  /** Up to three numbers, each counted today. */
  figures?: readonly PageFigure[];
  /** The list's chips (`IndexFilters look="bar"`). */
  filters?: ReactNode;
  /** The record's own photo, beside its name. */
  picture?: ReactNode;
  skyline?: PageSkyline | null;
  /** `bar` is a working screen's: one short band that leaves room for work. */
  size?: "page" | "bar";
  children?: ReactNode;
}) {
  // A trail of only the site's own name says what the frame already says.
  const trail = crumbs.some((crumb) => crumb.href !== "/") ? crumbs : [];
  return (
    <header
      className={styles["cover"]}
      data-page-cover=""
      data-trail={trail.length ? "" : undefined}
      data-ground="night"
      data-size={size}
    >
      {trail.length ? (
        <nav aria-label="Breadcrumb" className={styles["trail"]}>
          <ol>
            {trail.map((crumb, index) => (
              <li key={`${crumb.label}-${index}`}>
                {crumb.href ? (
                  <Link href={crumb.href}>{crumb.label}</Link>
                ) : (
                  <span>{crumb.label}</span>
                )}
              </li>
            ))}
          </ol>
        </nav>
      ) : null}
      <div
        className={styles["coverBody"]}
        data-pictured={picture ? "" : undefined}
      >
        <div className={styles["words"]}>
          {eyebrow ? <div className={styles["eyebrow"]}>{eyebrow}</div> : null}
          {title ? (
            <div className={styles["name"]}>
              <h1>{title}</h1>
              {beside}
            </div>
          ) : null}
          {summary ? (
            <div className={styles["coverSummary"]}>{summary}</div>
          ) : null}
          {stamp ? <SourceStamp {...stamp} /> : null}
          {figures.length > 0 ? <CoverFigures figures={figures} /> : null}
          {children}
          {filters}
        </div>
        {picture ? <div className={styles["picture"]}>{picture}</div> : null}
        {actions ? <div className={styles["ends"]}>{actions}</div> : null}
      </div>
      {skyline ? <Skyline {...skyline} /> : null}
    </header>
  );
}

function CoverFigures({ figures }: { figures: readonly PageFigure[] }) {
  return (
    <dl className={styles["figures"]}>
      {figures.slice(0, 3).map((figure) => (
        <div key={figure.label}>
          <dt>{figure.label}</dt>
          <dd>{figure.value}</dd>
        </div>
      ))}
    </dl>
  );
}

const DOT = 6;
const SKYLINE_ROWS = 14;

/** Real numbers as columns of dots, the tallest the most. Nothing invented:
 * no numbers, no skyline. */
function Skyline({ values, label }: PageSkyline) {
  const most = Math.max(0, ...values);
  if (most === 0) {
    return null;
  }
  const wide = values.length * DOT;
  const tall = SKYLINE_ROWS * DOT;
  return (
    <svg
      className={styles["skyline"]}
      viewBox={`0 0 ${wide} ${tall}`}
      preserveAspectRatio="xMaxYMax meet"
      role="img"
      aria-label={label}
    >
      {values.map((value, column) =>
        Array.from(
          {
            length:
              value > 0
                ? Math.max(1, Math.round((value / most) * SKYLINE_ROWS))
                : 0,
          },
          (_, row) => (
            <circle
              key={`${column}-${row}`}
              cx={column * DOT + DOT / 2}
              cy={tall - row * DOT - DOT / 2}
              r={1.9}
            />
          ),
        ),
      )}
    </svg>
  );
}

/** The white sheet a page's contents sit on, under its cover. */
export function PageSheet({
  className,
  aside = false,
  children,
}: {
  className?: string | undefined;
  /** The page keeps a rail beside its contents. */
  aside?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(styles["sheet"], className)}
      data-page-sheet=""
      data-aside={aside ? "" : undefined}
    >
      {children}
    </div>
  );
}

/** One of the few numbers a page leads with: "3,723" over "open". */
export interface PageFigure {
  readonly value: ReactNode;
  readonly label: string;
}

/**
 * A title on the sheet itself, with a line under it and quiet actions beside
 * that line: a form's, or a page with no cover.
 */
export function PageHead({
  title = null,
  summary = null,
  actions = null,
  figures = [],
  stamp = null,
  className,
  children = null,
}: {
  /** Who said what this page lists and when we last checked: `SourceStamp`. */
  stamp?: SourceStampProps | null;
  /** Left out when the page bar already names the page (an Index). */
  title?: ReactNode;
  /** Up to three numbers beside the title, each counted today. */
  figures?: readonly PageFigure[];
  /** One line under the title: counts, or what the record is in a sentence. */
  summary?: ReactNode;
  /** Quiet links beside the summary, such as a calendar subscription. */
  actions?: ReactNode;
  className?: string;
  /** Anything that belongs to the head, such as a photo of the place. */
  children?: ReactNode;
}) {
  return (
    <header className={cn(styles["head"], className)}>
      {figures.length > 0 ? (
        <div className={styles["titleRow"]}>
          <h1 className={styles["title"]}>{title}</h1>
          <dl className={styles["figures"]}>
            {figures.slice(0, 3).map((figure) => (
              <div key={figure.label}>
                <dt>{figure.label}</dt>
                <dd>{figure.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : title ? (
        <h1 className={styles["title"]}>{title}</h1>
      ) : null}
      {actions ? (
        <div className={styles["summaryRow"]}>
          {summary ? <p className={styles["summary"]}>{summary}</p> : null}
          <div className={styles["actions"]}>{actions}</div>
        </div>
      ) : summary ? (
        <p className={styles["summary"]}>{summary}</p>
      ) : null}
      {stamp ? <SourceStamp {...stamp} /> : null}
      {children}
    </header>
  );
}

export interface SourceStampProps {
  /** Whose word it is, after "From": "180 employers' own sites". */
  readonly from: ReactNode;
  /** When we last read those sources: an instant, or a calendar day. */
  readonly checkedAt: string | null;
  /** Hours before the check counts as an earlier one. Default 48. */
  readonly staleAfterHours?: number;
  /** Ends the line with a link to ask Claude or ChatGPT for the same list. */
  readonly ask?: boolean;
  /** Fixed in tests and fixtures; the page's render time otherwise. */
  readonly now?: Date;
  /**
   * `frame`: one unbroken line with the exact time and no "ago", for the
   * signed-in frame. `row`: inside a row that already names the source, only
   * the time shows, amber once stale; the whole line stays its accessible
   * name.
   */
  readonly look?: "page" | "frame" | "row";
}

/** Where a person adds Buffalo Projects to Claude or ChatGPT. */
export const ASK_AGENT_HREF = "/developers#mcp";

// Buffalo's clock; a pattern can't import the domain's time module.
const DAY_ONLY = /^\d{4}-\d{2}-\d{2}$/u;
const DAY_FORMAT = new Intl.DateTimeFormat("en-US", {
  timeZone: BUFFALO_TIME_ZONE,
  month: "short",
  day: "numeric",
});
const TIME_FORMAT = new Intl.DateTimeFormat("en-US", {
  timeZone: BUFFALO_TIME_ZONE,
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

/**
 * The proof stamp: whose word a page or record is and when we last
 * checked it, the same on every section, record and reading. "From 180
 * employers' own sites · checked Dec 14, 6:12 AM". The mark says whether the
 * check is recent; an old check is shown as old, never hidden. The server
 * prints the absolute time, because pages are cached and "3h ago" would be
 * wrong an hour later; the reader's own clock adds how long ago it was.
 */
export function SourceStamp({
  from,
  checkedAt,
  staleAfterHours = 48,
  ask = false,
  now = new Date(),
  look = "page",
}: SourceStampProps) {
  const dayOnly = checkedAt ? DAY_ONLY.test(checkedAt) : false;
  const checked = checkedAt
    ? new Date(dayOnly ? `${checkedAt}T12:00:00Z` : checkedAt)
    : null;
  const valid = checked && !Number.isNaN(checked.getTime()) ? checked : null;
  const stale =
    !valid || now.getTime() - valid.getTime() > staleAfterHours * 3_600_000;
  const when = valid
    ? (dayOnly ? DAY_FORMAT : TIME_FORMAT).format(valid)
    : null;
  return (
    <p
      className={styles["stamp"]}
      data-slot="source-stamp"
      data-look={look}
      data-stale={stale ? "" : undefined}
    >
      <Freshness
        state={stale ? "stale" : "current"}
        size="sm"
        label={stale ? "Checked on an earlier day" : "Checked recently"}
      />
      <span>
        {look === "row" ? (
          <span className="sr-only">From {from} · checked </span>
        ) : (
          <>From {from}</>
        )}
        {when && checkedAt ? (
          <>
            {look === "row" ? null : " · checked "}
            <time dateTime={checkedAt}>{when}</time>
            {look === "page" ? (
              <CheckedAgo at={checkedAt} dayOnly={dayOnly} />
            ) : null}
          </>
        ) : look === "row" ? (
          "Not read yet"
        ) : null}
        {ask ? (
          <>
            {" · "}
            <Link href={ASK_AGENT_HREF} className={styles["stampAsk"]}>
              Ask Claude or ChatGPT
            </Link>
          </>
        ) : null}
      </span>
    </p>
  );
}

/** A section's title, how many it holds, and a note or action at its end. */
export function SectionHead({
  id,
  title,
  count,
  aside = null,
}: {
  /** The heading's id, for `aria-labelledby` and jump links. */
  id?: string | undefined;
  title: ReactNode;
  count?: number | undefined;
  aside?: ReactNode;
}) {
  return (
    <div className={styles["section"]}>
      <h2 id={id} className={styles["sectionTitle"]}>
        {title}
        {count === undefined ? null : (
          <>
            {" "}
            <span className={styles["count"]}>
              · {count.toLocaleString("en-US")}
            </span>
          </>
        )}
      </h2>
      {aside ? <div className={styles["sectionAside"]}>{aside}</div> : null}
    </div>
  );
}
