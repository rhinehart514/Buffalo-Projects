import type { CSSProperties, ReactNode } from "react";

import { DOCK_WIDTH } from "./dock/Dock";
import styles from "./Instrument.module.css";
import { Standby } from "./Standby";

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
      data-dock=""
      style={{ "--fi-dock-w": `${DOCK_WIDTH}px` } as CSSProperties}
    >
      <main id="fi-main">
        {children ?? (
          <>
            <Standby status="loading" what={what} />
            {/* The shape of what is coming, so the wait is never a blank field. */}
            <div className={styles["waitRows"]} aria-hidden>
              <span />
              <span />
              <span />
              <span />
            </div>
          </>
        )}
      </main>
    </div>
  );
}
