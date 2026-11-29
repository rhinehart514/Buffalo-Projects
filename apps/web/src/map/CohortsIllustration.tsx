import styles from "./CohortsIllustration.module.css";
import { Sketch } from "./OrganizationIllustration";

import { cn } from "@/lib/utils";

/** One landing on entry; the final drawing remains still. */
export function CohortsIllustration() {
  return (
    <div
      className={styles["scene"]}
      role="img"
      aria-label="A sketched Buffalo rocket flies in and lands on the moon, surrounded by wings, beef on weck, sponge candy, cereal, and a Buffalo pennant."
    >
      <svg
        viewBox="0 0 384 260"
        aria-hidden="true"
        className={styles["drawing"]}
      >
        <g
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity=".45"
        >
          <path d="m48 43 1 7m-4-3 7-1M326 85l1 7m-4-3 7-1M120 131l1 5m-3-2 5-1M255 74l1 6m-4-3 7-1" />
          <path d="M61 168h1m256-13h1M186 32h1" strokeWidth="3" />
        </g>
        <g className={styles["moon"]}>
          <path
            d="M42 271C59 224 109 182 178 180c70-5 136 33 169 91"
            fill="var(--bp-surface)"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="M48 267c24-50 71-83 133-83 70-5 130 31 160 83"
            fill="none"
            stroke="currentColor"
            opacity=".35"
          />
          <g fill="none" stroke="currentColor" strokeLinecap="round">
            <path
              d="M88 236c-8-7 9-16 23-13 18 3 20 12 7 17-12 5-26 1-30-4Zm4-1c5-9 19-10 28-3M255 224c-9-4-2-12 10-12 12 1 16 7 8 11-6 3-13 3-18 1ZM156 259c-11-7 3-19 23-17 23 1 29 14 13 21"
              strokeWidth="1.5"
            />
            <path
              d="m82 241-4 5m9-2-4 5m9-3-3 5m32-9 3 4m31-4-4-4m119-9 4 4m3-6 5 4m-44 9 2 1m-107-23 3-2"
              opacity=".45"
            />
          </g>
          <path
            d="M91 235c7-5 17-5 25-2m142-11 12-2m-99 33 15-1"
            stroke="var(--bp-signal-selected)"
            strokeWidth="4"
            strokeLinecap="round"
            opacity=".5"
          />
        </g>
        <ellipse
          className={styles["shadow"]}
          cx="194"
          cy="188"
          rx="24"
          ry="4"
          fill="currentColor"
          opacity=".12"
        />
        <g
          className={styles["dust"]}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        >
          <path d="m172 189-17-3m16 8-23 5m69-10 15-4m-14 9 23 4" />
        </g>
      </svg>
      <div className={cn(styles["taste"], styles["wing"])}>
        <Sketch crop={[50, 830, 280, 330]} source="buffalo-sketches" />
      </div>
      <div className={cn(styles["taste"], styles["weck"])}>
        <Sketch crop={[330, 830, 280, 330]} source="buffalo-sketches" />
      </div>
      <div className={cn(styles["taste"], styles["cereal"])}>
        <Sketch crop={[630, 470, 280, 330]} source="buffalo-sketches" />
      </div>
      <div className={cn(styles["taste"], styles["candy"])}>
        <Sketch crop={[330, 470, 280, 330]} source="buffalo-sketches" />
      </div>
      <div className={styles["flag"]}>
        <Sketch crop={[50, 470, 280, 330]} source="buffalo-sketches" />
      </div>
      <div className={styles["rocket"]}>
        <div className={styles["body"]}>
          <Sketch crop={[700, 670, 470, 375]} source="company-sketches" />
        </div>
        <svg
          className={styles["exhaust"]}
          viewBox="0 0 50 36"
          aria-hidden="true"
        >
          <path
            d="m16 2-4 21m12-21 1 30M32 2l7 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="m20 3 1 14m8-15 2 20"
            stroke="var(--bp-signal-selected)"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </div>
  );
}
