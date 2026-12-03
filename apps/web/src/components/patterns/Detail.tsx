import Link from "next/link";
import type { ReactNode } from "react";

import styles from "./Detail.module.css";

import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

/**
 * The Detail layout: one record read as a detail view: a thin bar with the way back, a centred
 * reading column (its head, its sections of rows, its activity) and the
 * record's properties down the side. The project page and a person's page
 * both compose from these parts, so every record reads the same way.
 */
export function DetailPage({
  trail,
  actions,
  side,
  sideFirst = false,
  children,
}: {
  /** Where this record sits, outermost first; the last is this record. */
  trail: readonly { label: string; href?: string }[];
  /** A few quiet actions at the bar's far end. */
  actions?: ReactNode;
  /** The record's properties. Without them the page is Read: one centred
   * column for a report, guide or doc. */
  side?: ReactNode;
  /** Below 1024px, put the side right after the record's head, before the
   * rest of the reading column: a role's or an event's way to apply belongs
   * on the first screen of a phone. */
  sideFirst?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={styles["page"]}>
      <nav className={styles["bar"]} aria-label="Where this is">
        <ol className={styles["trail"]}>
          {trail.map((step, index) => (
            <li key={`${step.label}-${index}`}>
              {index > 0 ? <Icon name="chevronRight" size={12} /> : null}
              {step.href && index < trail.length - 1 ? (
                <Link href={step.href} transitionTypes={["nav-back"]}>
                  {step.label}
                </Link>
              ) : (
                <span
                  aria-current={index === trail.length - 1 ? "page" : undefined}
                >
                  {step.label}
                </span>
              )}
            </li>
          ))}
        </ol>
        {actions ? <div className={styles["barActions"]}>{actions}</div> : null}
      </nav>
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
  children,
}: {
  title: ReactNode;
  lede?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className={styles["head"]}>
      <h1 className={styles["title"]}>{title}</h1>
      {lede ? <p className={styles["lede"]}>{lede}</p> : null}
      {children}
    </header>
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
      <div className={styles["sectionHead"]}>
        <h2 className={styles["sectionTitle"]} id={id}>
          {title}
          {count !== undefined ? (
            <span className={styles["count"]}>{count}</span>
          ) : null}
        </h2>
        {aside ? <div className={styles["sectionAside"]}>{aside}</div> : null}
      </div>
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

/** A labelled group of properties down the side. */
export function DetailProperties({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  return (
    <div>
      {title ? <h2 className={styles["propertiesTitle"]}>{title}</h2> : null}
      <dl className={styles["properties"]}>{children}</dl>
    </div>
  );
}

export function DetailProperty({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className={styles["property"]}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** A word said in its tone: live, good news, or quiet. */
export function DetailWord({
  tone,
  children,
}: {
  tone?: "live" | "good" | "quiet" | undefined;
  children: ReactNode;
}) {
  return (
    <span className={styles["tone"]} data-tone={tone}>
      {children}
    </span>
  );
}
