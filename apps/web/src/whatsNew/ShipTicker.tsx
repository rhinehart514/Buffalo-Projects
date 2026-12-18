import { shipLog, stampParts } from "./log";
import styles from "./ShipTicker.module.css";

import { Link } from "@/components/common/Link";
import { todayIso } from "@/time/buffaloDate";

/**
 * The one-line bar above the site nav (canvas: daily shipping, option E, in
 * place): the latest live change, one click from the ledger. Nothing shows
 * before the first ship.
 */
export function ShipTicker({ today = todayIso() }: { today?: string }) {
  const latest = shipLog(today)[0];
  if (!latest) {
    return null;
  }
  const { day, month } = stampParts(latest.date);
  return (
    <div className={styles["ticker"]} data-ship-ticker>
      <span className={styles["when"]}>
        {latest.date === today ? "SHIPPED TODAY" : `SHIPPED ${month} ${day}`}
      </span>
      <Link href={latest.href} className={styles["what"]}>
        {latest.title} →
      </Link>
    </div>
  );
}
