"use client";

import type { PendingQuestion } from "./contracts";
import styles from "./Instrument.module.css";
import { Reply } from "./Reply";
import type { ProfileActions } from "./useProfile";

import { FLOAT } from "@/components/motion/float";
import { Panel } from "@/components/patterns/Panel";

/** A question that waits on you, opened in place under its row. */
export function AnswerPanel({
  question,
  text,
  onAnswer,
  onClose,
}: {
  question: PendingQuestion;
  /** The question in words. */
  text: string;
  onAnswer: ProfileActions["answer"];
  onClose: () => void;
}) {
  return (
    <Panel className={styles["panel"]} aria-label="Answer" {...FLOAT}>
      <p className={styles["statement"]}>{text}</p>
      <Reply
        key={question.id}
        question={question}
        onAnswer={async (asked, answer, note) => {
          await onAnswer(asked, answer, note);
          onClose();
        }}
      />
    </Panel>
  );
}
