import type { ReactNode } from "react";

import { type IndexFilter, IndexFilters } from "./IndexFilters";
import styles from "./IndexPage.module.css";

import { Link } from "@/components/common/Link";
import { HoverGround } from "@/components/patterns/HoverGround";
import {
  type PageCrumb,
  type PageFigure,
  type PageSkyline,
  PageCover,
  PageSheet,
  SectionHead,
  type SourceStampProps,
} from "@/components/patterns/PageHead";
import { Properties, Property } from "@/components/patterns/Properties";
import { LinkPending } from "@/components/ui/LinkPending";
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
 * cover names the list, says what it is and counts it, then the sheet holds
 * the listings straight away. Facts sit in the rail beside the listings from
 * 1024px and after them on a phone; answers and link lists come last.
 */
export function IndexPage({
  crumbs,
  title,
  summary,
  stamp = null,
  actions = null,
  figures = [],
  photo = null,
  skyline = null,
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
  /** One line under the name, in the section's own voice. */
  summary: ReactNode;
  /** Whose word the list is and when we last checked it. */
  stamp?: SourceStampProps | null;
  /** Quiet links at the cover's far end, such as Map or a calendar. */
  actions?: ReactNode;
  /** Up to three numbers on the cover, each counted today. */
  figures?: readonly PageFigure[];
  /** A photo of the page's place, beside its name on the cover. */
  photo?: ReactNode;
  /** The list's own figures as a skyline of dots on the cover. */
  skyline?: PageSkyline | null;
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
    <div className={cn(styles["page"], "bp-system")} data-layout="index">
      {structuredData ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
        />
      ) : null}
      <PageCover
        crumbs={crumbs}
        title={title}
        summary={summary}
        stamp={stamp}
        figures={figures}
        actions={actions}
        skyline={skyline}
        picture={photo}
      />
      <PageSheet className={styles["body"]} aside={Boolean(aside)}>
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
      </PageSheet>
    </div>
  );
}

/**
 * One listing: the whole row opens `href`; `extra` holds its own links. A row
 * reads as a mark that says whose it is, the title, one quiet meta line, and
 * figures on the right edge.
 */
export function IndexRow({
  href,
  title,
  mark = null,
  meta = null,
  detail = null,
  side = null,
  extra = null,
  tags,
}: {
  href: string;
  title: ReactNode;
  /** A 36px tile before the title (an initial, a picture, a date). */
  mark?: ReactNode;
  meta?: ReactNode;
  detail?: ReactNode;
  side?: ReactNode;
  extra?: ReactNode;
  /** The words IndexFilters narrows by, in `data-tags`. */
  tags?: string | undefined;
}) {
  return (
    <li
      className={styles["row"]}
      data-listing=""
      data-marked={mark ? "" : undefined}
      data-tags={tags}
    >
      {mark ? <div className={styles["rowMark"]}>{mark}</div> : null}
      <div className={styles["rowCopy"]}>
        <Link
          href={href}
          className={styles["rowLink"]}
          transitionTypes={["nav-forward"]}
        >
          {title}
          <LinkPending />
        </Link>
        {meta ? <span className={styles["rowMeta"]}>{meta}</span> : null}
        {detail ? <span className={styles["rowDetail"]}>{detail}</span> : null}
        {extra ? <div className={styles["rowExtra"]}>{extra}</div> : null}
      </div>
      {side ? <div className={styles["rowSide"]}>{side}</div> : null}
    </li>
  );
}

/** A plain list of rows on one plate. */
export function IndexRows({
  label,
  children,
}: {
  label?: string;
  children: ReactNode;
}) {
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
 */
export function IndexGroup({
  id,
  title,
  count,
  rows,
  visible = VISIBLE,
  children = null,
}: {
  id: string;
  title: ReactNode;
  count?: number;
  rows: readonly ReactNode[];
  /** Rows shown before the rest fold: 8. */
  visible?: number;
  /** A note under the heading. */
  children?: ReactNode;
}) {
  const shownCount = visible;
  const shown = rows.slice(0, shownCount);
  const rest = rows.slice(shownCount);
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
