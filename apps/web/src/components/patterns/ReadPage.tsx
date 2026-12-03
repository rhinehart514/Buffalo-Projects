import Link from "next/link";
import type { ReactNode } from "react";

import styles from "./ReadPage.module.css";

import { cn } from "@/lib/utils";

export interface ReadCrumb {
  readonly label: string;
  readonly href: string;
}

/**
 * The Read layout (Library: Detail without its rail): reports, guides, data,
 * docs and legal pages. A breadcrumb, a display heading, the lede, a narrow
 * column of facts beside the heading (when it was reviewed, its sources), then
 * the text in a reading column. Without `title` it is the frame alone, for a
 * page that still draws its own heading inside it.
 */
export function ReadPage({
  crumbs = [],
  eyebrow,
  title,
  lede,
  meta,
  children,
}: {
  crumbs?: readonly ReadCrumb[];
  /** A word or two above the heading: the kind of page. */
  eyebrow?: ReactNode;
  title?: string;
  /** The answer or summary, in a sentence or two. */
  lede?: ReactNode;
  /** Facts beside the heading on a wide screen, under it on a phone. */
  meta?: ReactNode;
  children: ReactNode;
}) {
  return (
    <article className={cn(styles["page"], "bp-system")} data-layout="read">
      {title ? (
        <header className={styles["header"]} data-meta={meta ? "" : undefined}>
          <div>
            {crumbs.length > 0 ? (
              <nav aria-label="Breadcrumb" className={styles["crumbs"]}>
                <ol>
                  {crumbs.map((crumb) => (
                    <li key={crumb.href}>
                      <Link href={crumb.href}>{crumb.label}</Link>
                    </li>
                  ))}
                </ol>
              </nav>
            ) : null}
            {eyebrow ? <p className={styles["eyebrow"]}>{eyebrow}</p> : null}
            <h1 className={styles["title"]}>{title}</h1>
            {lede ? <div className={styles["lede"]}>{lede}</div> : null}
          </div>
          {meta ? <div className={styles["meta"]}>{meta}</div> : null}
        </header>
      ) : null}
      <div className={styles["body"]} data-framed={title ? "" : undefined}>
        {children}
      </div>
    </article>
  );
}
