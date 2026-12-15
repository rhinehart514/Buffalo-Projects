import type { ReactNode } from "react";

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
import { serializeJsonLd } from "@/lib/jsonLd";
import { cn } from "@/lib/utils";

export interface IndexCrumb extends PageCrumb {
  readonly href: string;
}

/** One filter chip in the toolbar: a link to the list narrowed to it. */
export interface IndexFilter {
  readonly href: string;
  readonly label: string;
  readonly count?: number | undefined;
}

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
  figures = [],
  photo = null,
  jump = [],
  filters = [],
  filtersLabel = "Filters",
  currentFilter,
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
      {band ? <div className={styles["band"]}>{band}</div> : null}
      <PageCrumbs
        crumbs={crumbs}
        title={title}
        figures={figures}
        actions={actions}
      />
      <div className={styles["body"]} data-aside={aside ? "" : undefined}>
        <PageHead className={styles["head"]} summary={summary} stamp={stamp}>
          {photo}
        </PageHead>
        <div className={styles["listings"]}>
          {filters.length > 0 ? (
            <nav aria-label={filtersLabel} className={styles["toolbar"]}>
              <ul>
                {filters.map((filter) => (
                  <li key={filter.href}>
                    <Link
                      href={filter.href}
                      className={styles["chip"]}
                      aria-current={
                        filter.href === currentFilter ? "page" : undefined
                      }
                    >
                      {filter.label}
                      {/* A space for screen readers ("Free 12"); flex drops it. */}
                      {filter.count === undefined ? null : (
                        <>
                          {" "}
                          <span>{filter.count.toLocaleString("en-US")}</span>
                        </>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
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
 */
export function IndexRow({
  href,
  title,
  mark = null,
  meta = null,
  detail = null,
  side = null,
  extra = null,
}: {
  href: string;
  title: ReactNode;
  /** A 36px tile before the title: an initial, a picture, a date. */
  mark?: ReactNode;
  meta?: ReactNode;
  detail?: ReactNode;
  side?: ReactNode;
  extra?: ReactNode;
}) {
  return (
    <li
      className={styles["row"]}
      data-listing=""
      data-marked={mark ? "" : undefined}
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
  children = null,
}: {
  id: string;
  title: ReactNode;
  count?: number;
  rows: readonly ReactNode[];
  /** A note under the heading. */
  children?: ReactNode;
}) {
  const shown = rows.slice(0, VISIBLE);
  const rest = rows.slice(VISIBLE);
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
            <ol className={styles["rows"]} start={VISIBLE + 1}>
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
    <div className={styles["tableScroller"]} role="region" aria-label={label}>
      {children}
    </div>
  );
}
