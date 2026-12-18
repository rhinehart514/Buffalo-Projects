import styles from "./RocketLoader.module.css";

import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";
import { cn } from "@/lib/utils";

/**
 * Delayed, indeterminate loading mark: the 3D rocket, turning. Content never
 * waits for the animation.
 */
export function RocketLoader({
  message = "Loading Buffalo Projects",
  compact = false,
}: {
  message?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(styles["loader"], compact ? styles["compact"] : "")}
      role="status"
      aria-label={message}
    >
      <BuffaloProjectsMark working className={styles["rocket"]} />
      <span className={styles["message"]}>{message}</span>
    </div>
  );
}
