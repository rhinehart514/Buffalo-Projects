"use client";

import { m, useReducedMotion } from "motion/react";

import styles from "./Chrome.module.css";
import { ChromeMenu } from "./ChromeMenu";

import { Count } from "@/components/ui/Count";
import { Icon } from "@/components/ui/Icon";
import { Key } from "@/components/ui/Key";
import { cn } from "@/lib/utils";

/** What putting one project in This Week can do now, and why not. */
export interface ThisWeekState {
  readonly ready: boolean;
  readonly note: string;
}

function Act({
  full,
  brief,
  hint,
  disabled,
  onClick,
}: {
  full: string;
  brief: string;
  hint: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={cn(styles["act"], styles["hinted"])}
      disabled={disabled}
      aria-keyshortcuts={hint}
      aria-label={full}
      onClick={onClick}
    >
      <span className={styles["full"]} aria-hidden>
        {full}
      </span>
      <span className={styles["brief"]} aria-hidden>
        {brief}
      </span>
      <span className={styles["hint"]}>
        <Key>{hint}</Key>
      </span>
    </button>
  );
}

/**
 * What can be done to what is selected, as one small plate at the foot of the
 * window: the count, the three things you do most, More for the rest, and a
 * clear. It rises in and falls out; with reduced motion it only fades.
 */
export function SelectionBar({
  count,
  busy,
  thisWeek,
  onCopy,
  onSend,
  onShare,
  onPrivate,
  onThisWeek,
  onClear,
}: {
  count: number;
  /** The word for what is being done now, while it is. */
  busy: string | null;
  /** Only with one project selected. */
  thisWeek: ThisWeekState | null;
  onCopy: () => void;
  onSend: () => void;
  onShare: () => void;
  onPrivate: () => void;
  onThisWeek: () => void;
  onClear: () => void;
}) {
  const still = useReducedMotion();
  const working = busy !== null;
  const copying = busy === "Copying";
  const sharing = busy === "Sharing";
  return (
    <m.div
      className={styles["selection"]}
      data-selection=""
      role="toolbar"
      aria-label="Selected projects"
      initial={still ? { opacity: 0 } : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={
        still
          ? { opacity: 0, transition: { duration: 0.15 } }
          : {
              opacity: 0,
              y: 8,
              transition: { duration: 0.15, ease: "easeOut" },
            }
      }
      transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <span className={styles["count"]}>
        <b>
          <Count to={count} />
        </b>
        <span className={styles["long"]}> selected</span>
      </span>
      <Act
        full={copying ? "Copying" : count > 1 ? "Copy links" : "Copy link"}
        brief={copying ? "Copying" : "Copy"}
        hint="c"
        disabled={working}
        onClick={onCopy}
      />
      <Act
        full="Send"
        brief="Send"
        hint="p"
        disabled={working}
        onClick={onSend}
      />
      <Act
        full={sharing ? "Sharing" : "Share with team"}
        brief={sharing ? "Sharing" : "Team"}
        hint="↵"
        disabled={working}
        onClick={onShare}
      />
      <ChromeMenu
        label="More"
        placement="above"
        rows={[
          {
            id: "private",
            label: "Make private",
            hint: "x",
            disabled: working,
            onSelect: onPrivate,
          },
          ...(thisWeek
            ? [
                {
                  id: "this-week",
                  label: "Suggest for This Week in Buffalo",
                  note: thisWeek.note,
                  disabled: working || !thisWeek.ready,
                  onSelect: onThisWeek,
                },
              ]
            : []),
        ]}
        trigger={({ ref, open, menuId, toggle }) => (
          <button
            ref={ref}
            type="button"
            className={styles["act"]}
            aria-haspopup="menu"
            aria-expanded={open}
            aria-controls={open ? menuId : undefined}
            onClick={toggle}
          >
            More
          </button>
        )}
      />
      <button
        type="button"
        className={cn(styles["act"], styles["clear"], styles["hinted"])}
        aria-label="Clear the selection"
        aria-keyshortcuts="Escape"
        title="Clear (esc)"
        onClick={onClear}
      >
        <Icon name="x" size={16} />
      </button>
    </m.div>
  );
}
