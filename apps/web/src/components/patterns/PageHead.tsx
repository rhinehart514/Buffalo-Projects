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
 * Where a page sits, outermost first, without the page itself: its title
 * names it. One line on the page's gutter that sticks under the shell while
 * the page scrolls, so it must be a direct child of the page, never inside
 * a grid cell. `actions` sit at its far end.
 */
export function PageCrumbs({
  crumbs,
  actions = null,
}: {
  crumbs: readonly PageCrumb[];
  actions?: ReactNode;
}) {
  if (!crumbs.length && !actions) {
    return null;
  }
  return (
    <div className={styles["crumbs"]}>
      <nav aria-label="Breadcrumb">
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
      {actions ? <div className={styles["crumbActions"]}>{actions}</div> : null}
    </div>
  );
}

/**
 * The page's one title, a line under it and quiet actions beside that line.
 * Every layout opens with it, on the gutter's left edge.
 */
export function PageHead({
  title,
  summary = null,
  actions = null,
  className,
  children = null,
}: {
  title: ReactNode;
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
      <h1 className={styles["title"]}>{title}</h1>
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
