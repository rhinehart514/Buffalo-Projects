import Link from "next/link";
import type { ReactNode } from "react";

import styles from "./IndexPage.module.css";

import { cn } from "@/lib/utils";

export interface IndexCrumb {
  readonly label: string;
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
 * The Index layout (Library: Pages · Index): a breadcrumb, the heading, one
 * line of counts, then the list straight away. Facts sit beside the list on a
 * wide screen and after it on a phone; answers and link lists come after.
 * Every list of records in the product renders inside it.
 */
export function IndexPage({
  crumbs,
  title,
  summary,
  actions = null,
  photo = null,
  jump = [],
  filters = [],
  filtersLabel = "Filters",
  currentFilter,
  aside = null,
  more = null,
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
  /** Ways to narrow the list, as filter chips in the toolbar above it. */
  filters?: readonly IndexFilter[];
  /** What the chips are, for assistive tech: "Event topics". */
  filtersLabel?: string;
  /** The chip this page already is, by its href. */
  currentFilter?: string | undefined;
  /** Facts and related pages, beside the list when there is room. */
  aside?: ReactNode;
  /** Answers, link lists and notes after the list. */
  more?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className={cn(styles["page"], "bp-system")} data-layout="index">
      <header className={styles["header"]}>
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
        <h1>{title}</h1>
        <div className={styles["summary"]}>
          <p>{summary}</p>
          {actions ? <div className={styles["actions"]}>{actions}</div> : null}
        </div>
        {photo}
      </header>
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
                  {filter.count === undefined ? null : (
                    <span>{filter.count.toLocaleString("en-US")}</span>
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
      <div className={styles["body"]} data-aside={aside ? "" : undefined}>
        <div className={styles["listings"]}>{children}</div>
        {aside ? <aside className={styles["aside"]}>{aside}</aside> : null}
        {more ? <div className={styles["more"]}>{more}</div> : null}
      </div>
    </main>
  );
}
