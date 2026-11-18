/**
 * Check - the tick a row shows when it is picked: off, on, or some (part of
 * a group). A mark, not a control: the row or the hit area around it is
 * what you press.
 */

import styles from "./Check.module.css";
import { Icon } from "./Icon";

export function Check({ state }: { state: "off" | "on" | "some" }) {
  return (
    <span
      data-slot="check"
      className={styles["check"]}
      data-state={state}
      aria-hidden
    >
      {state === "on" ? (
        <Icon name="check" size={12} />
      ) : state === "some" ? (
        <Icon name="minus" size={12} />
      ) : null}
    </span>
  );
}
