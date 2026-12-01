import Link from "next/link";
import type { ReactNode } from "react";

import styles from "./Peek.module.css";

export interface PeekFact {
  readonly label: string;
  readonly value: ReactNode;
  /** The source did not say it: the value is quieter ("Not listed"). */
  readonly unstated?: boolean;
}

/**
 * A record as it opens beside a Grid: its name and one line under it, the
 * one way to act on it, then its facts and sections. The record's own page
 * keeps everything else.
 */
export function Peek({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  /** The record's one action, from `PeekAction`. */
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <article className={styles["peek"]} data-slot="peek">
      <header className={styles["head"]}>
        <h2 className={styles["title"]}>{title}</h2>
        {subtitle ? <p className={styles["subtitle"]}>{subtitle}</p> : null}
      </header>
      {action}
      {children}
    </article>
  );
}

/** The record's one action, with where it leads beside it. */
export function PeekAction({
  children,
  note,
}: {
  children: ReactNode;
  note?: ReactNode;
}) {
  return (
    <div className={styles["action"]}>
      {children}
      {note ? <span className={styles["destination"]}>{note}</span> : null}
    </div>
  );
}

/** Label and value, one per line, between hairlines. */
export function PeekFacts({ facts }: { facts: readonly PeekFact[] }) {
  return (
    <dl className={styles["facts"]}>
      {facts.map((fact) => (
        <div key={fact.label}>
          <dt>{fact.label}</dt>
          <dd data-unstated={fact.unstated || undefined}>{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A titled part of the record: its own words, or a short list of links. */
export function PeekSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className={styles["section"]}>
      <h3>{title}</h3>
      {children}
    </section>
  );
}

/** A quiet line: a source, an attribution, or why the record is missing. */
export function PeekNote({ children }: { children: ReactNode }) {
  return <p className={styles["note"]}>{children}</p>;
}

/** Links to the record's own records, one a line. */
export function PeekLinks({
  links,
}: {
  links: readonly {
    readonly href: string;
    readonly label: string;
    readonly meta?: string | null;
  }[];
}) {
  return (
    <ul className={styles["links"]}>
      {links.map((link) => (
        <li key={link.href}>
          <Link href={link.href}>{link.label}</Link>
          {link.meta ? <span>{link.meta}</span> : null}
        </li>
      ))}
    </ul>
  );
}
