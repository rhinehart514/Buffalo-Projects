import type { ReactNode } from "react";

import styles from "./Detail.module.css";

import { Link } from "@/components/common/Link";
import {
  type PageCrumb,
  type PageFigure,
  PageCrumbs,
  PageHead,
  SectionHead,
} from "@/components/patterns/PageHead";
import { Properties, Property } from "@/components/patterns/Properties";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

/**
 * The Detail layout: one record. Crumbs that stick under the shell, then the
 * record's column (its head, its sections of rows, its activity) with its
 * properties in a sticky rail beside it from 1024px. The project page and a
 * person's page both compose from these parts, so every record reads the
 * same way.
 */
export function DetailPage({
  trail,
  actions,
  cover = null,
  side,
  sideFirst = false,
  children,
}: {
  /** Where this record sits, outermost first; the last is this record, which
   * its `DetailHead` names, so the crumbs stop before it. */
  trail: readonly PageCrumb[];
  /** A few quiet actions at the crumbs' far end. */
  actions?: ReactNode;
  /** The record's own picture across the top, above the crumbs, in colour
   * with its credit (`PlaceBand tone="color"`). */
  cover?: ReactNode;
  /** The record's properties. Without them the page is Read: one column on
   * the gutter for a report, guide or doc. */
  side?: ReactNode;
  /** Below 1024px, put the side right after the record's head, before the
   * rest of the column: a role's or an event's way to apply belongs on the
   * first screen of a phone. */
  sideFirst?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={styles["page"]}>
      {cover ? <div className={styles["cover"]}>{cover}</div> : null}
      <PageCrumbs crumbs={trail.slice(0, -1)} actions={actions} />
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
    </div>
  );
}

/** The record's name and, when it has one, what it is in a sentence. */
export function DetailHead({
  title,
  lede,
  figures,
  children,
}: {
  title: ReactNode;
  lede?: ReactNode;
  /** Up to three facts as figures beside the name: pay, a date, a count. */
  figures?: readonly PageFigure[];
  children?: ReactNode;
}) {
  return (
    <PageHead
      className={styles["head"]}
      title={title}
      summary={lede}
      figures={figures}
    >
      {children}
    </PageHead>
  );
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

/** What happened, newest first, each with who or what said it. */
export function DetailFeed({ children }: { children: ReactNode }) {
  return <ol className={styles["feed"]}>{children}</ol>;
}

export function DetailEvent({
  mark,
  line,
  when,
  note,
  quote,
}: {
  /** One or two letters: who, or where it came from. */
  mark: string;
  line: ReactNode;
  /** When it happened, said short. */
  when?: string;
  note?: ReactNode;
  quote?: ReactNode;
}) {
  return (
    <li className={styles["event"]}>
      <span className={styles["eventMark"]} aria-hidden="true">
        {mark}
      </span>
      <div>
        <div className={styles["eventHead"]}>
          <p className={styles["eventLine"]}>{line}</p>
          {when ? <span className={styles["eventWhen"]}>{when}</span> : null}
        </div>
        {note ? <p className={styles["eventNote"]}>{note}</p> : null}
        {quote ? (
          <blockquote className={styles["quote"]}>{quote}</blockquote>
        ) : null}
      </div>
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
