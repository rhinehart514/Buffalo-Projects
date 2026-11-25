import Link from "next/link";
import type { ReactNode } from "react";

import styles from "./Record.module.css";
import {
  whenWords,
  type Standing,
  type WitnessRow,
  type WorkRow,
} from "./recordView";
import { ReachWord } from "./Statement";

import { cn } from "@/lib/utils";

/** A row's address: the person's own tab for a site, ours for a page. */
function Name({
  href,
  children,
}: {
  href: string | null;
  children: ReactNode;
}) {
  if (!href) {
    return children;
  }
  return /^https?:/u.test(href) ? (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ) : (
    <Link href={href}>{children}</Link>
  );
}

function StandingCell({
  standing,
  nowMs,
}: {
  standing: Standing;
  nowMs: number;
}) {
  const when = whenWords(standing.at, nowMs);
  return (
    <td className={styles["fit"]} data-cell="side">
      <span className={styles["word"]} data-tone={standing.tone}>
        {standing.word}
      </span>
      {when ? <span className={styles["muted"]}> {when}</span> : null}
    </td>
  );
}

/**
 * What the person makes and helps make: one row per thing, with their part
 * and where it stands. A thing they made says who reported it; a thing they
 * helped make says whose it is and who confirmed it. The owner gets a word
 * for who sees each row, which they press to change where they may.
 */
export function WorkTable({
  rows,
  nowMs,
  onToggle,
}: {
  rows: readonly WorkRow[];
  nowMs: number;
  /** The owner's control over what a row reaches; absent for a visitor. */
  onToggle?: ((id: string) => void) | undefined;
}) {
  const owner = rows.some((row) => row.reach);
  return (
    <table className={styles["table"]}>
      <thead>
        <tr>
          <th scope="col">What</th>
          <th scope="col">Part</th>
          <th scope="col">Standing</th>
          {owner ? (
            <th scope="col">
              <span className={styles["srOnly"]}>Who sees it</span>
            </th>
          ) : null}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          // A credit stands on both sides' word, so it has no toggle here.
          const toggle =
            onToggle && !row.fixed ? () => onToggle(row.id) : undefined;
          return (
            <tr key={row.id}>
              <td data-cell="lead" className={styles["strong"]}>
                <Name href={row.href}>{row.title}</Name>
                {row.of ? (
                  <p className={styles["sub"]}>{row.of}’s project</p>
                ) : null}
                {row.line ? <p className={styles["sub"]}>{row.line}</p> : null}
                {row.detail ? (
                  <p className={styles["sub"]}>{row.detail}</p>
                ) : null}
              </td>
              <td data-cell="part" className={styles["muted"]}>
                {row.part}
              </td>
              <StandingCell standing={row.standing} nowMs={nowMs} />
              {owner ? (
                <td className={styles["fit"]} data-cell="act">
                  {row.reach ? (
                    <ReachWord
                      reach={row.reach}
                      about={row.title}
                      onToggle={toggle}
                    />
                  ) : null}
                </td>
              ) : null}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/**
 * What people who saw the work said, apart from the work: each in their own
 * words, with who said it, and plainly not confirmed by anyone but them.
 */
export function WitnessTable({
  rows,
  nowMs,
  onToggle,
}: {
  rows: readonly WitnessRow[];
  nowMs: number;
  onToggle?: ((id: string) => void) | undefined;
}) {
  const owner = rows.some((row) => row.reach);
  return (
    <table className={styles["table"]}>
      <thead>
        <tr>
          <th scope="col">Who</th>
          <th scope="col">What they said</th>
          <th scope="col">Standing</th>
          {owner ? (
            <th scope="col">
              <span className={styles["srOnly"]}>Who sees it</span>
            </th>
          ) : null}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            <td
              data-cell="lead"
              className={cn(styles["strong"], styles["fit"])}
            >
              {row.who}
            </td>
            <td data-cell="line">{row.said}</td>
            <StandingCell standing={row.standing} nowMs={nowMs} />
            {owner ? (
              <td className={styles["fit"]} data-cell="act">
                {row.reach ? (
                  <ReachWord
                    reach={row.reach}
                    about={row.said}
                    onToggle={
                      onToggle && !row.held ? () => onToggle(row.id) : undefined
                    }
                  />
                ) : null}
              </td>
            ) : null}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
