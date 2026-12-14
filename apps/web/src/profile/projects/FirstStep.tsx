"use client";

import styles from "./FirstStep.module.css";
import { PROOF } from "./frame";
import { SourceAdder } from "./panes";

import { Link } from "@/components/common/Link";
import type { YourProject } from "@/profile/public/record/ownerActions";
import { STAGE, STAGE_ORDER } from "@/profile/public/record/words";

/**
 * A builder's first sitting (12/14): no project of theirs reads a source
 * yet, so the measures table would be a row of blanks. Instead, the project
 * they just kept, and the one step that makes it measure itself: one of
 * their busiest repositories with a tap, or any repo or site address. The
 * ladder says what each source proves; nothing here is a promise the record
 * can't keep. Once a source is read, the table takes over.
 */
export function FirstStep({
  item,
  onAdded,
}: {
  item: YourProject;
  onAdded: () => void;
}) {
  return (
    <section className={styles["step"]} aria-labelledby="first-step-name">
      <div className={styles["head"]}>
        <p className={styles["kept"]}>Kept · only you see it</p>
        <h2 id="first-step-name" className={styles["name"]}>
          {item.project.name}
        </h2>
        <p className={styles["lead"]}>
          It’s an Idea for now. Add where it lives and it measures itself from
          there: nothing to fill in, and its Stage moves only on what that
          source shows.
        </p>
      </div>
      <SourceAdder projectId={item.project.id} focus onAdded={onAdded} />
      <ol className={styles["ladder"]} aria-label="What moves its Stage">
        {STAGE_ORDER.map((stage, index) => (
          <li key={stage} data-now={index === 0 ? "" : undefined}>
            <span className={styles["word"]}>{STAGE[stage].word}</span>
            <span className={styles["proof"]}>
              {index === 0 ? "Now · your words" : PROOF[stage]}
            </span>
          </li>
        ))}
      </ol>
      <p className={styles["quiet"]}>
        Nothing built yet? Leave it here; it stays an Idea until a source shows
        more. Selling or counting visitors already?{" "}
        <Link href="/sources">Connect Stripe or Plausible</Link>.
      </p>
    </section>
  );
}
