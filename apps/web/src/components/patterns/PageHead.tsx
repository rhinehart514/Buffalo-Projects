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

/**
 * The page bar: where a page sits, outermost first, in one 48px line across
 * the pane that sticks under the shell while the page scrolls (Linear's
 * frame, shadcn's header height, 2026-12-11). A list names itself in it:
 * `title` is then the page's h1 and `figures` its counts beside it. A record
 * leaves `title` out and opens with its own PageHead. Must be a direct child
 * of the page, never inside a grid cell. `actions` sit at its far end.
 */
export function PageCrumbs({
  crumbs,
  title = null,
  figures = [],
  purpose = null,
  beside = null,
  filters = null,
  actions = null,
}: {
  crumbs: readonly PageCrumb[];
  /** The page's own name, as its h1, when the page has no PageHead title. */
  title?: ReactNode;
  /** What the page is for, six words or fewer, beside the title. */
  purpose?: ReactNode;
  /** Up to three counts beside the title: "3,880 open". */
  figures?: readonly PageFigure[];
  /** One small control right after the title, such as who can see it. */
  beside?: ReactNode;
  /** The list's chips after its purpose (`IndexFilters look="bar"`). */
  filters?: ReactNode;
  actions?: ReactNode;
}) {
  if (!crumbs.length && !actions && !title) {
    return null;
  }
  return (
    <div className={styles["crumbs"]} data-page-bar="">
      <div className={styles["trail"]}>
        {crumbs.length ? (
          <nav aria-label="Breadcrumb" data-titled={title ? "" : undefined}>
            <ol>
              {crumbs.map((crumb, index) => (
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
        {title ? <h1 className={styles["barTitle"]}>{title}</h1> : null}
        {title && beside ? beside : null}
        {title && purpose ? (
          <p className={styles["barPurpose"]}>{purpose}</p>
        ) : null}
        {title && filters ? filters : null}
        {title && figures.length > 0 ? (
          <dl className={styles["barFigures"]}>
            {figures.slice(0, 3).map((figure) => (
              <div key={figure.label}>
                <dt>{figure.label}</dt>
                <dd>{figure.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
      {actions ? <div className={styles["crumbActions"]}>{actions}</div> : null}
    </div>
  );
}

/**
 * The page's one title, a line under it and quiet actions beside that line.
 * Every layout opens with it, on the gutter's left edge.
 */
/** One of the few numbers a page leads with: "3,723" over "open". */
export interface PageFigure {
  readonly value: ReactNode;
  readonly label: string;
}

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
 * The proof stamp (12/14): whose word a page or record is and when we last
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
