import Link from "next/link";
import type { ReactNode } from "react";

import styles from "./IndexPage.module.css";

import { HoverGround } from "@/components/patterns/HoverGround";
import { LinkPending } from "@/components/ui/LinkPending";
import { serializeJsonLd } from "@/lib/jsonLd";
import { cn } from "@/lib/utils";

export interface IndexCrumb {
  readonly label: string;
  readonly href: string;
}

export interface IndexJump {
  readonly id: string;
  readonly label: string;
  readonly count?: number;
}

/**
 * The Index layout: a list of records. Every listing page shares it: a breadcrumb, the
 * heading, one line of counts, then the listings straight away. Facts sit
 * beside the listings on a wide screen and after them on a phone; answers and
 * link lists for search come after the listings.
 */
export function IndexPage({
  crumbs,
  title,
  summary,
  actions = null,
  photo = null,
  jump = [],
  aside = null,
  more = null,
  structuredData = null,
  children,
}: {
  /** Steps above this page; the heading names the page itself. */
  crumbs: readonly IndexCrumb[];
  title: string;
  /** One short line of counts under the heading. */
  summary: ReactNode;
  /** Quiet links beside the counts, such as a calendar subscription. */
  actions?: ReactNode;
  /** A photo of the page's place under the heading, with its credit. */
  photo?: ReactNode;
  /** Sections a person can jump to, such as days; shown when there are two or more. */
  jump?: readonly IndexJump[];
  /** Facts and related pages, beside the listings when there is room. */
  aside?: ReactNode;
  /** Answers, link lists and notes after the listings. */
  more?: ReactNode;
  structuredData?: object | null;
  children: ReactNode;
}) {
  return (
    <div className={cn(styles["page"], "bp-system")}>
      {structuredData ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
        />
      ) : null}
      <header className={styles["header"]}>
        <nav aria-label="Breadcrumb" className={styles["crumbs"]}>
          <ol>
            {crumbs.map((crumb) => (
              <li key={crumb.href}>
                <Link href={crumb.href}>{crumb.label}</Link>
              </li>
            ))}
          </ol>
        </nav>
        <h1>{title}</h1>
        <div className={styles["summary"]}>
          <p>{summary}</p>
          {actions ? <div className={styles["actions"]}>{actions}</div> : null}
        </div>
        {photo}
      </header>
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
      <div className={styles["body"]} data-aside={aside ? "" : undefined}>
        <div className={styles["listings"]}>{children}</div>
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
  start,
}: {
  label?: string;
  children: ReactNode;
  start?: number;
}) {
  return (
    <HoverGround className={styles["plate"]}>
      <ol className={styles["rows"]} aria-label={label} start={start}>
        {children}
      </ol>
    </HoverGround>
  );
}

/**
 * A titled group of rows. Past `visible` rows the rest sit behind "Show all",
 * still in the page for anyone reading the HTML.
 */
export function IndexGroup({
  id,
  title,
  count,
  rows,
  visible = 8,
  children = null,
}: {
  id: string;
  title: ReactNode;
  count?: number;
  rows: readonly ReactNode[];
  visible?: number;
  /** A note under the heading. */
  children?: ReactNode;
}) {
  const shown = rows.slice(0, visible);
  const rest = rows.slice(visible);
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={styles["group"]}
    >
      <h2 id={`${id}-title`}>
        {title}
        {count === undefined ? null : (
          <>
            {" "}
            <span>· {count.toLocaleString("en-US")}</span>
          </>
        )}
      </h2>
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
            <ol className={styles["rows"]} start={visible + 1}>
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
      {hideTitle ? null : <h2>{title}</h2>}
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
      <h2>{title}</h2>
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

/** Label and value pairs; numbers line up. */
export function IndexFacts({
  title,
  facts,
  children = null,
}: {
  title?: string;
  facts: readonly (readonly [string, ReactNode])[];
  children?: ReactNode;
}) {
  return (
    <section aria-label={title} className={styles["facts"]}>
      {title ? <h2>{title}</h2> : null}
      {facts.length ? (
        <dl>
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {children}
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
