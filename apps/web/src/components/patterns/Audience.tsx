/**
 * Audience - who can see what this screen shows (12/16), said beside it in
 * the page bar, never hidden in a menu: "Only you", "Team · 4 people",
 * "Anyone with this link". One glyph, one line, quiet ink.
 */

import styles from "./Audience.module.css";

import { Link2, Lock, Users } from "@/icons";

export type AudienceKind = "me" | "team" | "link";

const GLYPH = { me: Lock, team: Users, link: Link2 } as const;

export function audienceWords(kind: AudienceKind, people?: number): string {
  if (kind === "me") {
    return "Only you";
  }
  if (kind === "link") {
    return "Anyone with this link";
  }
  return people
    ? `Team · ${people} ${people === 1 ? "person" : "people"}`
    : "Team";
}

export function Audience({
  kind,
  people,
  detail,
}: {
  kind: AudienceKind;
  /** On a team: how many people see it. */
  people?: number | undefined;
  /** What they see, when the label alone would not say: "their projects and moves". */
  detail?: string | undefined;
}) {
  const Glyph = GLYPH[kind];
  return (
    <p className={styles["audience"]} data-kind={kind}>
      <Glyph size={14} aria-hidden="true" />
      <span>
        <span className="sr-only">Who sees this: </span>
        {audienceWords(kind, people)}
        {detail ? <span className={styles["detail"]}> · {detail}</span> : null}
      </span>
    </p>
  );
}
