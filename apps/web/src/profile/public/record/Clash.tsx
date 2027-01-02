"use client";

import styles from "./Record.module.css";

import { Button } from "@/components/ui/Button";

/**
 * Something was changed after this page read it and before the person saved:
 * what stands now, and theirs still here to use or let go.
 */
export function Clash({
  now,
  yours,
  busy,
  onYours,
  onTheirs,
}: {
  /** What stands now; "" when it was taken out. */
  now: string;
  /** What they chose, when it isn't still in front of them. */
  yours?: string;
  busy: boolean;
  onYours: () => void;
  onTheirs: () => void;
}) {
  return (
    <div className={styles["clash"]} role="alert">
      <p className={styles["quiet"]}>
        {now
          ? `This was changed to “${now}” after you opened it.`
          : "This was taken out after you opened it."}{" "}
        {yours ? `Yours, “${yours}”, isn’t saved.` : "Yours isn’t saved."}
      </p>
      <span className={styles["clashMoves"]}>
        <Button size="xs" disabled={busy} onClick={onYours}>
          Use mine
        </Button>
        <Button variant="ghost" size="xs" disabled={busy} onClick={onTheirs}>
          {now ? "Keep that one" : "Leave it out"}
        </Button>
      </span>
    </div>
  );
}
