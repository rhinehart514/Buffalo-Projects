import type { ReactNode } from "react";

import styles from "./Detail.module.css";

import { Link } from "@/components/common/Link";
import {
  type PageCrumb,
  type PageFigure,
  PageCover,
  PageSheet,
  SectionHead,
} from "@/components/patterns/PageHead";
import { Properties, Property } from "@/components/patterns/Properties";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

/**
 * The Detail layout: one record. Its cover names it (`head`), then the
 * sheet holds the record's column (sections of rows, its activity) with its
 * properties in a sticky rail beside it from 1024px. Every record reads the
 * same way.
 */
export function DetailPage({
  trail,
  actions = null,
  head = null,
  cover = null,
  side,
  sideFirst = false,
  children,
}: {
  /** Where this record sits, outermost first; the last is this record, which
   * its `head` names, so the crumbs stop before it. */
  trail: readonly PageCrumb[];
  /** A few quiet actions at the crumbs' far end. */
  actions?: ReactNode;
  /** Its name and what it is, on the cover. */
  head?: DetailHead | null;
  /** The record's own photo, in colour, beside its name (`PlaceBand`). */
  cover?: ReactNode;
  /** The record's properties. Without them the page is Read: one column for
   * a report, guide or doc. */
  side?: ReactNode;
  /** Below 1024px, put the side before the column: a role's or an event's way
   * to apply belongs on the first screen of a phone. */
  sideFirst?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={styles["page"]}>
      <PageCover
        crumbs={trail.slice(0, -1)}
        actions={actions}
        eyebrow={head?.eyebrow}
        title={head?.title}
        summary={head?.lede}
        figures={head?.figures}
        picture={cover}
      >
        {head?.more}
      </PageCover>
      <PageSheet>
        <div
          className={styles["panes"]}
          data-read={side ? undefined : ""}
          data-side-first={side && sideFirst ? "" : undefined}
        >
          <div className={styles["main"]}>{children}</div>
          {side ? (
            <aside className={styles["side"]} aria-label="Properties">
              {side}
            </aside>
          ) : null}
        </div>
      </PageSheet>
    </div>
  );
}

/** The record's name and what it is, as its cover says them. */
export interface DetailHead {
  readonly title: ReactNode;
  /** A word or two above the name: the kind of record. */
  readonly eyebrow?: ReactNode;
  /** What it is, in a sentence. */
  readonly lede?: ReactNode;
  /** Up to three facts as figures: pay, a date, a count. */
  readonly figures?: readonly PageFigure[];
  /** Anything else the cover carries: a stamp, its few actions. */
  readonly more?: ReactNode;
}

/** A named group of rows, with how many and a note or action at its end. */
export function DetailSection({
  id,
  title,
  count,
  aside,
  children,
}: {
  id: string;
  title: string;
  count?: number;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={styles["section"]} aria-labelledby={id}>
      <SectionHead id={id} title={title} count={count} aside={aside} />
      {children}
    </section>
  );
}

export function DetailRows({ children }: { children: ReactNode }) {
  return <ul className={styles["rows"]}>{children}</ul>;
}

/** Where a row stands, drawn as a small mark at its start. */
export type DetailState = "open" | "done" | "ended" | "plain";

/**
 * One row: its mark, its name (a link, a button that opens it in place, or
 * plain), what else is true of it at the far end, and what opens under it.
 */
export function DetailRow({
  id,
  state = "plain",
  title,
  href,
  onToggle,
  open = false,
  controls,
  meta,
  children,
}: {
  id?: string;
  state?: DetailState;
  title: ReactNode;
  href?: string;
  /** Opens the row's body in place; the title becomes the button. */
  onToggle?: () => void;
  open?: boolean;
  /** The id of the body the toggle opens. */
  controls?: string;
  meta?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li id={id} className={styles["row"]} data-open={open ? "" : undefined}>
      <div className={styles["rowLine"]}>
        <span className={styles["mark"]} data-state={state} aria-hidden="true">
          {state === "done" ? <Icon name="check" size={12} /> : null}
        </span>
        {onToggle ? (
          <Button
            variant="surface"
            className={styles["rowTitle"]}
            aria-expanded={open}
            aria-controls={controls}
            onClick={onToggle}
          >
            {title}
          </Button>
        ) : href ? (
          <Link href={href} className={styles["rowTitle"]}>
            {title}
          </Link>
        ) : (
          <span className={styles["rowTitle"]}>{title}</span>
        )}
        {meta ? <span className={styles["rowMeta"]}>{meta}</span> : null}
      </div>
      {children ? (
        <div className={styles["rowBody"]} id={controls}>
          {children}
        </div>
      ) : null}
    </li>
  );
}

/** A labelled group of properties down the side, as `Properties`. */
export function DetailProperties({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  return <Properties title={title}>{children}</Properties>;
}

/** One label and its value, as `Property`. */
export const DetailProperty = Property;

/** A word said in its tone: live, good news, or quiet. */
export function DetailWord({
  tone,
  children,
}: {
  tone?: "live" | "good" | "quiet" | undefined;
  children: ReactNode;
}) {
  return (
    <span className={styles["tone"]} data-slot="detail-word" data-tone={tone}>
      {children}
    </span>
  );
}
