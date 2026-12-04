import type { ReactNode } from "react";

import styles from "./ReadPage.module.css";

import { PageCrumbs, PageHead } from "@/components/patterns/PageHead";
import { cn } from "@/lib/utils";

export interface ReadCrumb {
  readonly label: string;
  readonly href: string;
}

/**
 * The Read layout (Library: Detail without its rail): reports, guides, data,
 * docs and legal pages. Crumbs, the title and its lede on the gutter, a
 * narrow column of facts beside the head (when it was reviewed, its sources),
 * then the text to the reading measure. Without `title` it is the frame
 * alone, for a page that still draws its own heading inside it.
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
      <PageCrumbs crumbs={crumbs} />
      {title ? (
        <div className={styles["header"]} data-meta={meta ? "" : undefined}>
          <div>
            {eyebrow ? <p className={styles["eyebrow"]}>{eyebrow}</p> : null}
            <PageHead title={title}>
              {lede ? <div className={styles["lede"]}>{lede}</div> : null}
            </PageHead>
          </div>
          {meta ? <div className={styles["meta"]}>{meta}</div> : null}
        </div>
      ) : null}
      <div className={styles["body"]} data-framed={title ? "" : undefined}>
        {children}
      </div>
    </article>
  );
}
