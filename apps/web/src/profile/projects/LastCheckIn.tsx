import styles from "./Delivered.module.css";

import { Link } from "@/components/common/Link";
import { Audience } from "@/components/patterns/Audience";
import { CheckCircle, UserCheck } from "@/icons";
import { closedOf } from "@/profile/public/record/handoffWords";
import type { HandoffRead } from "@/projectRecord/handoffStore";
import { dayWords } from "@/time/buffaloDate";

/*
 * What you said you'd do at your last check-in, and older steps still open,
 * each with how it stands: where the next check-in starts. Only yours, and
 * a list, never a score.
 */
export function LastCheckIn({ steps }: { steps: readonly HandoffRead[] }) {
  if (!steps.length) {
    return null;
  }
  return (
    <section className={styles["part"]} aria-labelledby="check-in-head">
      <div className={styles["head"]}>
        <h2 id="check-in-head" className={styles["title"]}>
          Last check-in, you said
        </h2>
        <Audience kind="me" />
      </div>
      <ol className={styles["rows"]}>
        {steps.map((step) => {
          const closed = closedOf(step, {});
          return (
            <li key={step.id} className={styles["row"]}>
              <span
                className={styles["mark"]}
                data-evidence={closed?.by === "evidence" ? "" : undefined}
                aria-hidden="true"
              >
                {closed?.by === "evidence" ? (
                  <CheckCircle size={14} />
                ) : closed ? (
                  <UserCheck size={14} />
                ) : null}
              </span>
              <span className={styles["what"]}>
                <Link href={`/h/${step.id}`} className={styles["ask"]}>
                  {step.ask}
                </Link>
                <span className={styles["sub"]}>
                  {[
                    step.projectName,
                    step.checkIn ? `said ${dayWords(step.checkIn.on)}` : null,
                    step.checkIn?.by ? `by ${dayWords(step.checkIn.by)}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  {closed?.by === "evidence" ? (
                    <>
                      {" · closed by "}
                      {closed.url ? (
                        <a href={closed.url} rel="noreferrer">
                          {closed.title}
                        </a>
                      ) : (
                        closed.title
                      )}
                    </>
                  ) : null}
                </span>
              </span>
              <span className={styles["when"]}>
                {closed ? "Done" : step.turn === "done" ? "Dropped" : "Open"}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
