import styles from "./Changelog.module.css";
import { shipLog, stampParts } from "./log";

import { Link } from "@/components/common/Link";
import { ReadPage } from "@/components/patterns/ReadPage";

/** /changelog: every live change, newest first, with the place to open it. */
export function Changelog({ today }: { today: string }) {
  return (
    <ReadPage>
      <div className={styles["page"]}>
        <h1 className={styles["title"]}>What’s new</h1>
        <section className={styles["ledger"]} aria-label="Every change">
          <ol className={styles["rows"]}>
            {shipLog(today).map((entry) => {
              const stamp = stampParts(entry.date);
              const [action] = entry.links;
              return (
                <li
                  key={entry.key}
                  id={entry.href.split("#")[1]}
                  className={styles["row"]}
                >
                  <span className={styles["stamp"]}>
                    <span className={styles["stampDay"]}>{stamp.day}</span>
                    <span className={styles["stampMonth"]}>{stamp.month}</span>
                  </span>
                  <div className={styles["change"]}>
                    <p className={styles["rowTitle"]}>{entry.title}</p>
                    <p className={styles["says"]}>{entry.says}</p>
                    {action ? (
                      <Link href={action.href} className={styles["action"]}>
                        {action.label}
                      </Link>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </ReadPage>
  );
}
