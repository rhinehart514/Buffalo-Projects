/** Key - a key cap. `on` says what it sits on, which decides how it is cut. */

import styles from "./Key.module.css";

export function Key({
  children,
  on,
}: {
  children: string;
  on?: "sunk" | "dark" | "darker" | "blue" | undefined;
}) {
  return (
    <kbd data-slot="key" className={styles["key"]} data-on={on} aria-hidden>
      {children}
    </kbd>
  );
}
