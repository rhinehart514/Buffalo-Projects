"use client";

import { Link } from "next-view-transitions";
import type { ReactNode } from "react";

import e from "./EmptyPreview.module.css";

export interface PreviewRow {
  readonly key: string;
  readonly lead: ReactNode;
  readonly name: string;
  readonly sub: string;
  readonly word?: string | undefined;
  readonly href?: string | undefined;
}

/**
 * An empty screen that shows what it will hold: its name, one line, one way
 * forward, and underneath the screen's own rows, made from what is already
 * true (your projects, who can see them), quieter than they will be. Never
 * invented people or roles; with nothing real to show, only the outline of a
 * row.
 */
export function EmptyPreview({
  title,
  text,
  action,
  rows,
}: {
  title: string;
  text: string;
  action: { label: string; href: string };
  rows: readonly PreviewRow[];
}) {
  return (
    <section className={e["empty"]} aria-label={title} data-empty-preview="">
      <div className={e["say"]}>
        <h2>{title}</h2>
        <p>{text}</p>
        <Link href={action.href} className={e["action"]}>
          {action.label}
        </Link>
      </div>
      <ul
        className={e["rows"]}
        data-outline={rows.length === 0 ? "" : undefined}
        data-many={rows.length > 3 ? "" : undefined}
      >
        {rows.length > 0
          ? rows.map((row) => (
              <li key={row.key}>
                {row.href ? (
                  <Link href={row.href} className={e["row"]}>
                    <RowInside row={row} />
                  </Link>
                ) : (
                  <div className={e["row"]}>
                    <RowInside row={row} />
                  </div>
                )}
              </li>
            ))
          : [0, 1, 2].map((index) => (
              <li key={index} aria-hidden>
                <div className={e["row"]} data-ghost="">
                  <span className={e["ghostLead"]} />
                  <span className={e["ghostText"]}>
                    <i />
                    <i />
                  </span>
                </div>
              </li>
            ))}
      </ul>
    </section>
  );
}

function RowInside({ row }: { row: PreviewRow }) {
  return (
    <>
      <span className={e["lead"]}>{row.lead}</span>
      <span className={e["text"]}>
        <b>{row.name}</b>
        <span>{row.sub}</span>
      </span>
      {row.word ? <span className={e["word"]}>{row.word}</span> : null}
    </>
  );
}
