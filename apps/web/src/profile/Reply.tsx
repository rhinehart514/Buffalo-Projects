"use client";

import { useEffect, useRef, useState } from "react";

import type { PendingQuestion } from "./contracts";
import styles from "./Instrument.module.css";
import type { Answer, ProfileActions } from "./useProfile";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";

/** One question, answered in place: write back, say yes, or leave it. */
export function Reply({
  question,
  onAnswer,
}: {
  question: PendingQuestion;
  onAnswer: ProfileActions["answer"];
}) {
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const writing = question.onYes?.kind === "reply";
  const root = useRef<HTMLDivElement>(null);
  // The answer is what it was opened to give: typing starts in the field, or
  // the move is under the keyboard, so no key falls through to the page.
  useEffect(() => {
    root.current
      ?.querySelector<HTMLElement>("textarea, button:not(:disabled)")
      ?.focus();
  }, []);
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );

  // An answer can't be taken back once it is made (the exchange closes), so
  // it goes at once and says so plainly; the field is the step before it.
  async function answer(choice: Answer) {
    setFailed(false);
    setBusy(true);
    try {
      await onAnswer(question, choice, reply.trim());
      say({
        text:
          choice === "decline"
            ? "Declined. This can’t be taken back."
            : writing
              ? "Answer sent. It can’t be taken back."
              : `${question.yes}.`,
        irreversible: true,
      });
      if (alive.current) {
        setReply("");
      }
    } catch {
      setFailed(true);
      say({
        text: "Couldn’t send your answer. It’s still here.",
        keep: true,
        irreversible: true,
      });
    } finally {
      if (alive.current) {
        setBusy(false);
      }
    }
  }

  return (
    <div className={styles["block"]} ref={root}>
      {writing ? (
        <label className={styles["well"]}>
          <span className={styles["mono"]}>
            your answer · they see only this
          </span>
          <textarea
            rows={2}
            maxLength={2000}
            readOnly={busy}
            value={reply}
            onChange={(event) => setReply(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                (event.metaKey || event.ctrlKey) &&
                reply.trim() &&
                !busy
              ) {
                void answer("yes");
              }
            }}
          />
        </label>
      ) : null}
      <div className={styles["actions"]}>
        <Button
          variant="move"
          hint={writing ? "⌘↵" : "↵"}
          working={busy ? "Sending" : undefined}
          disabled={(writing && !reply.trim()) || busy}
          onClick={() => void answer("yes")}
        >
          {question.yes}
        </Button>
        {writing ? (
          <button
            type="button"
            className={styles["quiet"]}
            disabled={busy}
            onClick={() => void answer("decline")}
          >
            Decline
          </button>
        ) : null}
        <span className={styles["mono"]} role={failed ? "alert" : undefined}>
          {failed ? "Couldn’t send your answer. Try again." : question.context}
        </span>
      </div>
    </div>
  );
}
