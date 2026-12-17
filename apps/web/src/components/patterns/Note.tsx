import type { ReactNode } from "react";

import styles from "./Note.module.css";

import { AlertCircle, AlertTriangle, CheckCircle, Info } from "@/icons";
import { cn } from "@/lib/utils";

export type NoteTone = "info" | "warn" | "error" | "done";

const ICONS = {
  info: Info,
  warn: AlertTriangle,
  error: AlertCircle,
  done: CheckCircle,
} as const;

/**
 * One line said in place, on its tone's tint (the canvas's Note, 12/17):
 * `info` (blue: "Slots lock while Launch NY confirms."), `warn` (amber: "All
 * 16 slots are booked."), `error` (red: "3:20 was just taken. 4:20 is
 * open.") and `done` (blue check: "Booked for 3:20 PM."). Never a card, a
 * title or a paragraph. `error` is announced; the others are read in place.
 * Use Notice when the note carries the one thing to do about it, Say for
 * what just happened after a click.
 */
export function Note({
  tone = "info",
  className,
  children,
}: {
  tone?: NoteTone;
  className?: string;
  children: ReactNode;
}) {
  const Icon = ICONS[tone];
  return (
    <p
      className={cn(styles["note"], className)}
      data-tone={tone}
      role={tone === "error" ? "alert" : undefined}
    >
      <Icon size={14} aria-hidden />
      <span>{children}</span>
    </p>
  );
}

/**
 * A Note with the one thing to do about it beside it (the canvas's Notice,
 * 12/17): "LinkedIn didn't answer at 10:44 AM. Up to 300 jobs may be
 * missing." with Try again; "Saved. We'll remind you 3 days before it
 * closes." with Undo. `action` is a secondary Button at size sm.
 */
export function Notice({
  tone = "info",
  action,
  children,
}: {
  tone?: NoteTone;
  action: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={styles["notice"]}>
      <Note tone={tone}>{children}</Note>
      {action}
    </div>
  );
}
