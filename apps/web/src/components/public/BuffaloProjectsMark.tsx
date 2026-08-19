import { useId } from "react";

import styles from "./BuffaloProjectsMark.module.css";

export function BuffaloProjectsMark({ className }: { className?: string }) {
  const id = useId().replaceAll(":", "");
  const maskId = `buffalo-projects-rocket-${id}`;
  const filterId = `buffalo-projects-rocket-source-${id}`;

  return (
    <svg
      viewBox="180 110 680 740"
      className={`${styles["mark"]} ${className ?? ""}`}
      aria-hidden="true"
      focusable="false"
    >
      <filter id={filterId} colorInterpolationFilters="sRGB">
        <feColorMatrix
          type="matrix"
          values="0 0 1 0 0  0 0 1 0 0  0 0 1 0 0  0 0 0 1 0"
        />
      </filter>
      <mask id={maskId} className={styles["sourceMask"]}>
        <image
          href="/logo.png"
          width="1024"
          height="1024"
          filter={`url(#${filterId})`}
        />
      </mask>
      <rect
        className={styles["rocket"]}
        width="1024"
        height="1024"
        mask={`url(#${maskId})`}
      />
    </svg>
  );
}
