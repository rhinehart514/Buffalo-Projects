"use client";

// What is left of the profile's first part kit: the in-place answer panel
// and the focus return it uses. Both belong with the overlays (one Sheet and
// one focus-return), which move them; everything else now lives in
// components/ui, components/patterns/Say and its own profile module.

import { m } from "motion/react";
import { useEffect, useRef } from "react";

import type { PendingQuestion } from "./contracts";
import styles from "./Instrument.module.css";
import { Reply } from "./Reply";
import type { ProfileActions } from "./useProfile";

import { FLOAT } from "@/components/motion/float";

/**
 * Give focus back to whatever had it when this mounted, once it unmounts: a
 * panel or menu closing returns you to what opened it. Only when focus was
 * still inside it or fell to the page, never away from somewhere you went.
 */
export function useReturnFocus(inside: {
  readonly current: HTMLElement | null;
}) {
  useEffect(() => {
    const from = document.activeElement;
    const node = inside.current;
    return () => {
      const now = document.activeElement;
      const lost = !now || now === document.body || node?.contains(now);
      if (lost && from instanceof HTMLElement && from.isConnected) {
        from.focus();
      }
    };
  }, [inside]);
}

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
  const panel = useRef<HTMLDivElement>(null);
  useReturnFocus(panel);
  return (
    <m.div
      ref={panel}
      className={styles["panel"]}
      role="dialog"
      aria-label="Answer"
      {...FLOAT}
    >
      <p className={styles["statement"]}>{text}</p>
      <Reply
        key={question.id}
        question={question}
        onAnswer={async (asked, answer, note) => {
          await onAnswer(asked, answer, note);
          onClose();
        }}
      />
    </m.div>
  );
}
