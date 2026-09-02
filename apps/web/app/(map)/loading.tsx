/** The Map keeps its winter field while route data and WebGL initialize. */
import type { CSSProperties } from "react";

import styles from "./MapLoading.module.css";

export default function MapLoading() {
  return (
    <div
      className={`${styles["loading"]} bp-system`}
      role="status"
      aria-live="polite"
      aria-label="Opening the Buffalo map"
    >
      <div className={styles["loadingRail"]}>
        <div data-bp-enter className={styles["brand"]}>
          <span aria-hidden="true" className={styles["brandMark"]}>
            BP
          </span>
          <span className={styles["brandName"]}>BUFFALO PROJECTS</span>
        </div>

        <div
          data-bp-enter
          className={styles["loadingCopy"]}
          style={{ "--bp-enter-delay": "60ms" } as CSSProperties}
        >
          <div className={styles["searchPlaceholder"]} />
          <div className={styles["rule"]} />
          <p className={styles["eyebrow"]}>Buffalo &amp; Western New York</p>
          <h1 className={styles["title"]}>Opening the local field.</h1>
          <p className={styles["detail"]}>
            Jobs, events, places, and the complete results list are settling
            into view.
          </p>
        </div>
      </div>

      <div className={styles["loadingStage"]}>
        <div
          data-bp-enter
          className={styles["preparing"]}
          style={{ "--bp-enter-delay": "120ms" } as CSSProperties}
        >
          <span aria-hidden="true" className={styles["dot"]} />
          <p className={styles["preparingLabel"]}>Preparing the Map</p>
        </div>
      </div>
    </div>
  );
}
