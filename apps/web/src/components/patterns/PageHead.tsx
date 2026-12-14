import type { ReactNode } from "react";

import styles from "./PageHead.module.css";

import { Link } from "@/components/common/Link";
import { cn } from "@/lib/utils";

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
  actions = null,
}: {
  crumbs: readonly PageCrumb[];
  /** The page's own name, as its h1, when the page has no PageHead title. */
  title?: ReactNode;
  /** What the page is for, six words or fewer, beside the title. */
  purpose?: ReactNode;
  /** Up to three counts beside the title: "3,880 open". */
  figures?: readonly PageFigure[];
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
        {title && purpose ? (
          <p className={styles["barPurpose"]}>{purpose}</p>
        ) : null}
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
  className,
  children = null,
}: {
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
      {children}
    </header>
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
