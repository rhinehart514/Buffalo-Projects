import styles from "./BuffaloProjectsMark.module.css";

export function BuffaloProjectsMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="320 230 420 450"
      className={`${styles["rocket"]} ${className ?? ""}`}
      aria-hidden="true"
      focusable="false"
    >
      <use href="/brand/buffalo-projects-rocket.svg#buffalo-projects-rocket" />
    </svg>
  );
}
