import styles from "./whole.module.css";

/** The look's own classes, by name: `cx("tile date")`. */
export const cx = (names: string): string =>
  names
    .split(/\s+/u)
    .flatMap((name) => (name && styles[name] ? [styles[name]] : []))
    .join(" ");
