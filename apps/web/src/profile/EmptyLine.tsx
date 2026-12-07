"use client";

import styles from "./Instrument.module.css";

import { Link } from "@/components/common/Link";
import { Key } from "@/components/ui/Key";

/**
 * An empty place: one line, then the one thing to do about it with its key.
 * The action is a link when it goes somewhere and a button when it acts here.
 */
export function EmptyLine({
  title,
  text,
  action,
  hint,
  href,
  onAct,
}: {
  /** The empty state's own name, said large: "No one yet". */
  title?: string;
  text: string;
  action?: string;
  /** The key that does it from anywhere on the screen. */
  hint?: string;
  href?: string;
  onAct?: () => void;
}) {
  const inside = action ? (
    <>
      {action}
      {hint ? <Key>{hint}</Key> : null}
    </>
  ) : null;
  return (
    <p className={styles["emptyLine"]} data-titled={title ? "" : undefined}>
      {title ? <strong className={styles["emptyTitle"]}>{title}</strong> : null}
      <span>{text}</span>
      {inside && href ? (
        <Link href={href} className={styles["emptyAction"]}>
          {inside}
        </Link>
      ) : inside ? (
        <button type="button" className={styles["emptyAction"]} onClick={onAct}>
          {inside}
        </button>
      ) : null}
    </p>
  );
}
