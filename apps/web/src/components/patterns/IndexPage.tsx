import type { ReactNode } from "react";

import board from "./IndexBoard.module.css";
import { type IndexFilter, IndexFilters } from "./IndexFilters";
import styles from "./IndexPage.module.css";

import { Link } from "@/components/common/Link";
import { HoverGround } from "@/components/patterns/HoverGround";
import {
  type PageCrumb,
  type PageFigure,
  PageCrumbs,
  PageHead,
  SectionHead,
  type SourceStampProps,
} from "@/components/patterns/PageHead";
import { Properties, Property } from "@/components/patterns/Properties";
import { LinkPending } from "@/components/ui/LinkPending";
import { ChevronDown } from "@/icons";
import { serializeJsonLd } from "@/lib/jsonLd";
import { cn } from "@/lib/utils";

export interface IndexCrumb extends PageCrumb {
  readonly href: string;
}

export type { IndexFilter } from "./IndexFilters";

export interface IndexJump {
  readonly id: string;
  readonly label: string;
  readonly count?: number;
}

/**
 * The Index layout: a list of records. Every listing page shares it: the
 * page bar naming the list with its counts (Linear's frame, 2026-12-11), one
 * line under it, then the listings straight away. Facts sit
 * in the rail beside the head and listings from 1024px and after the
 * listings on a phone; answers and link lists come after the listings.
 */
export function IndexPage({
  crumbs,
  title,
  summary,
  stamp = null,
  actions = null,
  band = null,
  bar = null,
  head = null,
  figures = [],
  photo = null,
  jump = [],
  filters = [],
  filtersLabel = "Filters",
  currentFilter,
  filtersEnd = null,
  aside = null,
  more = null,
  structuredData = null,
  children,
}: {
  /** Steps above this page; the heading names the page itself. */
  crumbs: readonly IndexCrumb[];
  title: string;
  /** One line under the heading, in the section's own voice. */
  summary: ReactNode;
  /** Whose word the list is and when we last checked it, under the summary. */
  stamp?: SourceStampProps | null;
  /** Quiet links at the page bar's far end, such as Map or a calendar. */
  actions?: ReactNode;
  /** The picture across the top of the page, above the crumbs: a place
   * printed in ink, with its credit (`PlaceBand`). */
  band?: ReactNode;
  /**
   * The board's page bar in place of the crumbs (the canvas's board,
   * 12/17): a `PageBar` with the list's chips, its stamp and one action.
   * With it, `head` holds the LeadRow of Figures, the IndexSearch and the
   * LeadSentence, and the page fills the pane like a table does.
   */
  bar?: ReactNode;
  /** A page's own head in place of the page bar and summary: home's
   * "Buffalo, this week" headline with its numbers. Must hold the h1. */
  head?: ReactNode;
  /** Up to three counts beside the title in the page bar, each counted today. */
  figures?: readonly PageFigure[];
  /** A photo of the page's place under the heading, with its credit. */
  photo?: ReactNode;
  /** Sections a person can jump to, such as days; shown when there are two or more. */
  jump?: readonly IndexJump[];
  /** Ways to narrow the list, as filter chips in a toolbar above it. */
  filters?: readonly IndexFilter[];
  /** What the chips are, for assistive tech: "Event topics". */
  filtersLabel?: string;
  /** The chip this page already is, by its href. */
  currentFilter?: string | undefined;
  /** One control after the chips, such as Save this search. */
  filtersEnd?: ReactNode;
  /** Facts and related pages, beside the listings when there is room. */
  aside?: ReactNode;
  /** Answers, link lists and notes after the listings. */
  more?: ReactNode;
  structuredData?: object | null;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(styles["page"], bar && board["wide"], "bp-system")}
      data-layout="index"
    >
      {structuredData ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
        />
      ) : null}
      {band ? <div className={styles["band"]}>{band}</div> : null}
      {bar}
      {head || bar ? null : (
        <PageCrumbs
          crumbs={crumbs}
          title={title}
          figures={figures}
          actions={actions}
        />
      )}
      <div className={styles["body"]} data-aside={aside ? "" : undefined}>
        {head ? (
          <div className={styles["head"]}>{head}</div>
        ) : (
          <PageHead className={styles["head"]} summary={summary} stamp={stamp}>
            {photo}
          </PageHead>
        )}
        <div className={styles["listings"]}>
          {filters.length > 0 ? (
            <IndexFilters
              filters={filters}
              label={filtersLabel}
              current={currentFilter}
              end={filtersEnd}
            />
          ) : null}
          {jump.length > 1 ? (
            <nav aria-label="Jump to" className={styles["jump"]}>
              <ol>
                {jump.map((step) => (
                  <li key={step.id}>
                    <a href={`#${step.id}`}>
                      {step.label}
                      {step.count === undefined ? null : (
                        <>
                          {" "}
                          <span>{step.count.toLocaleString("en-US")}</span>
                        </>
                      )}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          ) : null}
          {children}
        </div>
        {aside ? <aside className={styles["aside"]}>{aside}</aside> : null}
        {more ? <div className={styles["more"]}>{more}</div> : null}
      </div>
    </div>
  );
}

/**
 * One listing: the whole row opens `href`; `extra` holds its own links. A row
 * reads as a mark that says whose it is, the title, one quiet meta line, and
 * figures on the right edge.
 *
 * In a board group (`look="board"`, the canvas's IndexRow, 12/17) the row is
 * one line across the pane: an `IndexTile`, the name over its meta line (an
 * `IndexNew` in it is blue), a `middle` column (a DayStrip, a pay Tag, a
 * time), a `right` column (one line over its `rightDetail`) and one
 * secondary `action` at the end. On a phone the middle and right columns
 * fall under the name.
 */
export function IndexRow({
  href,
  title,
  mark = null,
  meta = null,
  detail = null,
  side = null,
  extra = null,
  middle = null,
  right = null,
  rightDetail = null,
  action = null,
  tags,
}: {
  href: string;
  title: ReactNode;
  /** A 36px tile before the title (an initial, a picture, a date); on a
   * board an `IndexTile`. */
  mark?: ReactNode;
  meta?: ReactNode;
  detail?: ReactNode;
  side?: ReactNode;
  extra?: ReactNode;
  /** Board: the column after the name (a chart, pay, a time, Tags). */
  middle?: ReactNode;
  /** Board: the right column's line ("Care Coordinator · $21–27/hr"). */
  right?: ReactNode;
  /** Board: the quiet line under `right` ("Newest · today"). */
  rightDetail?: ReactNode;
  /** Board: one small secondary Button or ButtonLink ("See 82", "Apply"). */
  action?: ReactNode;
  /** The words IndexFilters narrows by, in `data-tags`. */
  tags?: string | undefined;
}) {
  return (
    <li
      className={cn(styles["row"], board["row"])}
      data-listing=""
      data-marked={mark ? "" : undefined}
      data-tags={tags}
    >
      {mark ? (
        <div className={cn(styles["rowMark"], board["mark"])}>{mark}</div>
      ) : null}
      <div className={cn(styles["rowCopy"], board["copy"])}>
        <Link
          href={href}
          className={cn(styles["rowLink"], board["name"])}
          transitionTypes={["nav-forward"]}
        >
          {title}
          <LinkPending />
        </Link>
        {meta ? (
          <span className={cn(styles["rowMeta"], board["meta"])}>{meta}</span>
        ) : null}
        {detail ? <span className={styles["rowDetail"]}>{detail}</span> : null}
        {extra ? <div className={styles["rowExtra"]}>{extra}</div> : null}
      </div>
      {middle ? <div className={board["middle"]}>{middle}</div> : null}
      {right || rightDetail ? (
        <div className={board["right"]}>
          {right ? <span className={board["rightLine"]}>{right}</span> : null}
          {rightDetail ? (
            <span className={board["rightDetail"]}>{rightDetail}</span>
          ) : null}
        </div>
      ) : null}
      {side ? <div className={styles["rowSide"]}>{side}</div> : null}
      {action ? <div className={board["action"]}>{action}</div> : null}
    </li>
  );
}

/**
 * A board row's 28px tile: one line icon for what the record is (a store,
 * a cross, a calendar), on a hairline square. Never a letter or a colour.
 */
export function IndexTile({ children }: { children: ReactNode }) {
  return (
    <span className={board["tile"]} aria-hidden>
      {children}
    </span>
  );
}

/** The blue part of a board row's meta line: "· 52 new", "· today". */
export function IndexNew({ children }: { children: ReactNode }) {
  return <span className={board["new"]}>{children}</span>;
}

/** A plain list of rows on one plate; `look="board"` on the pane's hairlines. */
export function IndexRows({
  label,
  look = "plate",
  children,
}: {
  label?: string;
  look?: "plate" | "board";
  children: ReactNode;
}) {
  if (look === "board") {
    return (
      <div className={board["board"]}>
        <HoverGround className={board["list"]}>
          <ol className={board["rows"]} aria-label={label}>
            {children}
          </ol>
        </HoverGround>
      </div>
    );
  }
  return (
    <HoverGround className={styles["plate"]}>
      <ol className={styles["rows"]} aria-label={label}>
        {children}
      </ol>
    </HoverGround>
  );
}

const VISIBLE = 8;

/**
 * A titled group of rows. Past eight rows the rest sit behind "Show all",
 * still in the page for anyone reading the HTML.
 *
 * `look="board"` is the canvas's group (12/17): a head with the title, its
 * count and how it is ordered ("Most new since Monday first") on the pane's
 * hairlines, board rows edge to edge, and past `visible` (5) a blue
 * "Show 175 more employers" (`moreLabel`) that opens the rest in place.
 */
export function IndexGroup({
  id,
  title,
  count,
  rows,
  look = "plate",
  order = null,
  visible,
  moreLabel,
  children = null,
}: {
  id: string;
  title: ReactNode;
  count?: number;
  rows: readonly ReactNode[];
  look?: "plate" | "board";
  /** Board: how the rows are ordered, at the head's end. */
  order?: ReactNode;
  /** Rows shown before the rest fold: 8, or 5 on a board. */
  visible?: number;
  /** Board: the fold's words for how many are left ("175 more employers"). */
  moreLabel?: (left: number) => string;
  /** A note under the heading. */
  children?: ReactNode;
}) {
  const shownCount = visible ?? (look === "board" ? 5 : VISIBLE);
  const shown = rows.slice(0, shownCount);
  const rest = rows.slice(shownCount);
  if (look === "board") {
    return (
      <section
        id={id}
        aria-labelledby={`${id}-title`}
        className={cn(styles["group"], board["board"])}
      >
        <IndexGroupHead id={`${id}-title`} title={title} count={count}>
          {order}
        </IndexGroupHead>
        {children ? <div className={board["note"]}>{children}</div> : null}
        {shown.length ? (
          <HoverGround className={board["list"]}>
            <ol className={board["rows"]}>{shown}</ol>
          </HoverGround>
        ) : null}
        {rest.length ? (
          <details className={board["rest"]}>
            <summary>
              <span data-closed="">
                Show{" "}
                {moreLabel
                  ? moreLabel(rest.length)
                  : `${rest.length.toLocaleString("en-US")} more`}
              </span>
              <span data-open="">Show fewer</span>
              <ChevronDown size={12} aria-hidden />
            </summary>
            <HoverGround className={board["list"]}>
              <ol className={board["rows"]} start={shownCount + 1}>
                {rest}
              </ol>
            </HoverGround>
          </details>
        ) : null}
      </section>
    );
  }
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={styles["group"]}
    >
      <SectionHead id={`${id}-title`} title={title} count={count} />
      {children}
      {shown.length ? (
        <HoverGround className={styles["plate"]}>
          <ol className={styles["rows"]}>{shown}</ol>
        </HoverGround>
      ) : null}
      {rest.length ? (
        <details className={styles["rest"]}>
          <summary>
            <span data-closed="">
              Show all {rows.length.toLocaleString("en-US")}
            </span>
            <span data-open="">Show fewer</span>
          </summary>
          <HoverGround className={styles["plate"]}>
            <ol className={styles["rows"]} start={shownCount + 1}>
              {rest}
            </ol>
          </HoverGround>
        </details>
      ) : null}
    </section>
  );
}

/**
 * A board group's head: the title with its count, and at its end how the
 * rows are ordered. On the pane's hairlines, edge to edge.
 */
export function IndexGroupHead({
  id,
  title,
  count,
  children = null,
}: {
  id?: string | undefined;
  title: ReactNode;
  count?: number | undefined;
  /** How the rows are ordered: "Newest first". */
  children?: ReactNode;
}) {
  return (
    <div className={board["head"]}>
      <h2 id={id} className={board["title"]}>
        {title}
        {count === undefined ? null : (
          <>
            {" "}
            <span className={board["count"]}>
              {count.toLocaleString("en-US")}
            </span>
          </>
        )}
      </h2>
      {children ? <span className={board["order"]}>{children}</span> : null}
    </div>
  );
}

/**
 * A board list while it loads: rows shaped like the ones coming (a tile and
 * three bars), still, announced once by the region that owns them.
 */
export function IndexRowsLoading({
  rows = 3,
  label,
}: {
  rows?: number;
  /** Said once: "Loading jobs". */
  label: string;
}) {
  return (
    <div className={board["board"]} role="status" aria-label={label}>
      <ol className={board["rows"]} aria-hidden>
        {Array.from({ length: rows }, (_, row) => (
          <li key={row} className={cn(board["row"], board["loading"])}>
            <span className={board["tile"]} />
            <span className={board["bar"]} data-width="name" />
            <span className={board["bar"]} data-width="middle" />
            <span className={board["bar"]} data-width="right" />
          </li>
        ))}
      </ol>
    </div>
  );
}

export interface IndexLink {
  /** Without one the entry is named but not linked. */
  readonly href?: string | null;
  readonly label: string;
  readonly count?: number | undefined;
}

/** A titled list of links to other pages, with a count when there is one. */
export function IndexLinks({
  title,
  links,
  current,
  hideTitle = false,
}: {
  title: string;
  links: readonly IndexLink[];
  /** The link to mark as this page. */
  current?: string;
  /** Name the list for screen readers only, for filters under a heading. */
  hideTitle?: boolean;
}) {
  if (!links.length) {
    return null;
  }
  return (
    <nav aria-label={title} className={styles["links"]}>
      {hideTitle ? null : <SectionHead title={title} />}
      <ul>
        {links.map((link) => {
          const count =
            link.count === undefined ? null : (
              <>
                {" "}
                <span>{link.count.toLocaleString("en-US")}</span>
              </>
            );
          return (
            <li key={link.href ?? link.label}>
              {link.href ? (
                <Link
                  href={link.href}
                  aria-current={link.href === current ? "page" : undefined}
                  className="relative"
                >
                  {link.label}
                  {count}
                  <LinkPending />
                </Link>
              ) : (
                <span>
                  {link.label}
                  {count}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Questions a searcher asks, answered from the current listings. */
export function IndexAnswers({
  title,
  answers,
  children = null,
}: {
  title: string;
  answers: readonly { readonly question: string; readonly answer: string }[];
  children?: ReactNode;
}) {
  if (!answers.length) {
    return null;
  }
  return (
    <section aria-label={title} className={styles["answers"]}>
      <SectionHead title={title} />
      <dl>
        {answers.map((entry) => (
          <div key={entry.question}>
            <dt>{entry.question}</dt>
            <dd>{entry.answer}</dd>
          </div>
        ))}
      </dl>
      {children}
    </section>
  );
}

/** Label and value pairs beside the listings, as `Properties`. */
export function IndexFacts({
  title,
  facts,
  children = null,
}: {
  title?: string;
  facts: readonly (readonly [string, ReactNode])[];
  /** Small print under the facts. */
  children?: ReactNode;
}) {
  return (
    <section aria-label={title}>
      <Properties title={title} note={children}>
        {facts.length
          ? facts.map(([label, value]) => (
              <Property key={label} label={label}>
                {value}
              </Property>
            ))
          : null}
      </Properties>
    </section>
  );
}

/** Small print after the listings: sourcing, attribution, method. */
export function IndexNote({ children }: { children: ReactNode }) {
  return <p className={styles["note"]}>{children}</p>;
}

/** A wide table that scrolls inside itself, never the page. */
export function IndexTableScroller({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    // Focusable so a keyboard can scroll a table wider than its column.
    <div
      className={styles["tableScroller"]}
      role="region"
      aria-label={label}
      tabIndex={0}
    >
      {children}
    </div>
  );
}
