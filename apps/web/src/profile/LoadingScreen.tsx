import type { ReactNode } from "react";

import styles from "./Instrument.module.css";

import { RocketMark } from "@/icons";

/**
 * What every signed-in page shows while it waits for who is signed in or for
 * its first read: the profile's own field and header, so it follows dark mode
 * and nothing moves when the screen arrives. `children` replaces the loading
 * line, for a wait that has run long.
 */
export function LoadingScreen({
  what = "your work",
  children,
}: {
  what?: string;
  children?: ReactNode;
}) {
  return (
    <div
      className={styles["screen"]}
      data-instrument=""
      data-waiting={children ? undefined : ""}
    >
      <main id="main-content">
        {children ?? (
          <>
            <div className={styles["waitMark"]} role="status">
              <RocketMark s={44} />
              <span className="sr-only">Loading {what}</span>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
