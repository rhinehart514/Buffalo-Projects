import type { DeliveredLine } from "@buffalo/schema";

import styles from "./Delivered.module.css";

import { Audience } from "@/components/patterns/Audience";
import { CheckCircle, UserCheck } from "@/icons";
import { SHORT_DAY } from "@/profile/public/record/handoffWords";

/*
 * What you delivered (12/17): the asks you or your agents finished, each
 * with where it was asked, by whom, and what closed it. Private to you, and
 * deleted with your account. A list, never a score.
 */

const SHOWN = 8;

export function Delivered({ lines }: { lines: readonly DeliveredLine[] }) {
  if (!lines.length) {
    return null;
  }
  const evidence = lines.filter((line) => line.closedBy === "evidence").length;
  return (
    <section className={styles["part"]} aria-labelledby="delivered-head">
      <div className={styles["head"]}>
        <h2 id="delivered-head" className={styles["title"]}>
          What you delivered
          <span className={styles["count"]}>
            {lines.length}
            {evidence ? ` · ${evidence} shown by a source` : ""}
          </span>
        </h2>
        <Audience kind="me" />
      </div>
      <ol className={styles["rows"]}>
        {lines.slice(0, SHOWN).map((line) => (
          <li key={line.id} className={styles["row"]}>
            <span
              className={styles["mark"]}
              data-evidence={line.closedBy === "evidence" ? "" : undefined}
              aria-hidden="true"
            >
              {line.closedBy === "evidence" ? (
                <CheckCircle size={14} />
              ) : (
                <UserCheck size={14} />
              )}
            </span>
            <span className={styles["what"]}>
              <span className={styles["ask"]}>{line.ask}</span>
              <span className={styles["sub"]}>
                {[
                  line.projectName ?? "Outside your projects",
                  `asked by ${line.askedBy}`,
                  line.agent ? `done by ${line.agent.label}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                {line.evidence ? (
                  <>
                    {" · closed by "}
                    {line.evidence.url ? (
                      <a href={line.evidence.url} rel="noreferrer">
                        {line.evidence.title}
                      </a>
                    ) : (
                      line.evidence.title
                    )}
                  </>
                ) : line.closedBy === "agent" ? (
                  " · marked done"
                ) : (
                  " · accepted"
                )}
              </span>
            </span>
            <span className={styles["when"]}>
              {SHORT_DAY.format(new Date(line.closedAt))}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
