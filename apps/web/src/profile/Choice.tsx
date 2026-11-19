import styles from "./Instrument.module.css";

/** One choice in a list: its name, and one line of what it does. */
export function Choice({
  name,
  what,
  disabled,
  onPick,
}: {
  name: string;
  what: string;
  disabled?: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      className={styles["choice"]}
      disabled={disabled}
      onClick={onPick}
    >
      <span className={styles["teamName"]}>{name}</span>
      <span className={styles["choiceWhat"]} title={what}>
        {what}
      </span>
    </button>
  );
}
