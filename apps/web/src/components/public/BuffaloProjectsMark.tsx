import styles from "./BuffaloProjectsMark.module.css";

import { cn } from "@/lib/utils";

export function BuffaloProjectsMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="320 230 420 450"
      data-slot="buffalo-projects-mark"
      className={cn(styles["rocket"], className)}
      aria-hidden="true"
      focusable="false"
    >
      <use href="/brand/buffalo-projects-rocket.svg#buffalo-projects-rocket" />
    </svg>
  );
}
