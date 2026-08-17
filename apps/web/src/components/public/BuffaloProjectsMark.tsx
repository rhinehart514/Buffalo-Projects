import styles from "./BuffaloProjectsMark.module.css";

export function BuffaloProjectsMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={`${styles["mark"]} ${className ?? ""}`}
      aria-hidden="true"
      focusable="false"
    >
      <path className={styles["ink"]} d="M7 5h28v19L23 31v28H7V5Z" />
      <path
        className={styles["blue"]}
        d="M34 5c14.4 0 23 7.5 23 19.2C57 36 48.4 43 34 43V5Z"
      />
      <path
        className={styles["lower"]}
        d="M34 32c14.1 0 23 5.6 23 15.2C57 56.8 48.1 61 34 61V32Z"
      />
      <path className={styles["door"]} d="m23 31 16-9v30L23 59V31Z" />
      <path className={styles["floor"]} d="m23 59 16-7 8 7H23Z" />
    </svg>
  );
}
