import styles from "./CollectionAnswers.module.css";

import type { HiringAnswer } from "@/queries/employerCareers";

/** A town or field's common questions, answered from the current listings. */
export function CollectionAnswers({
  title,
  answers,
}: {
  title: string;
  answers: readonly HiringAnswer[];
}) {
  if (!answers.length) {
    return null;
  }
  return (
    <section className={styles["answers"]} aria-labelledby="collection-answers">
      <h2 id="collection-answers">{title}</h2>
      <dl>
        {answers.map((entry) => (
          <div key={entry.question}>
            <dt>{entry.question}</dt>
            <dd>{entry.answer}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
