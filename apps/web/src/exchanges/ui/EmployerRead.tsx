"use client";

import { useCallback, useEffect, useState } from "react";

import {
  employerReadViewSchema,
  REPLY_WORDS,
  type EmployerReadView,
  type ReadAnswer,
} from "../pool";

import styles from "./LinkSheet.module.css";

import { Plate } from "@/components/composition/Plate";
import { Row, Rows } from "@/components/composition/Rows";

const REPLIES: readonly ReadAnswer["reply"][] = ["open", "filled", "cant-say"];

/**
 * What an employer sees: up to eight of its own postings people in Buffalo
 * asked about, each answered with one tap. No account. Nobody is named, and a
 * count of people appears only when it is large enough to single nobody out.
 */
export function EmployerReadSheet({
  view,
  onAnswer,
}: {
  view: EmployerReadView;
  onAnswer: (answer: ReadAnswer) => Promise<void>;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const left = view.questions.filter((item) => item.answered === null).length;
  return (
    <Plate tone="raised" as="main" className={styles["sheet"]}>
      <p className={styles["label"]}>
        People in Buffalo asked about {view.organizationName}’s postings
      </p>
      <h1 className={styles["subject"]}>
        {left === 0
          ? "Thank you. That’s all of them."
          : left === 1
            ? "Is this one still open?"
            : `Are these ${left} still open?`}
      </h1>
      <Rows label="Your postings">
        {view.questions.map((question) => (
          <Row
            key={question.askId}
            lead={question.subject.replace(/^Is (.+) still open\?$/, "$1")}
            detail={
              question.answered ??
              (question.askers
                ? `${question.askers} people are waiting to hear`
                : "Someone is waiting to hear")
            }
            action={
              question.answered ? null : (
                <span className={styles["actions"]}>
                  {REPLIES.map((reply) => (
                    <button
                      key={reply}
                      type="button"
                      disabled={busy !== null}
                      onClick={() => {
                        setBusy(question.askId);
                        void onAnswer({ askId: question.askId, reply }).finally(
                          () => setBusy(null),
                        );
                      }}
                    >
                      {REPLY_WORDS[reply]}
                    </button>
                  ))}
                </span>
              )
            }
          />
        ))}
      </Rows>
      <p className={styles["foot"]}>
        Sent by Buffalo Projects, which lists public job postings in Western New
        York. You don’t need an account. Each answer goes to the people who
        asked, with today’s date, as {view.organizationName}’s own words.
      </p>
    </Plate>
  );
}

type Load =
  | { status: "loading" }
  | { status: "gone" }
  | { status: "ready"; view: EmployerReadView };

async function call(token: string, init?: RequestInit) {
  const response = await fetch(
    `/api/employer-asks/${encodeURIComponent(token)}`,
    { cache: "no-store", ...init },
  );
  if (!response.ok) {
    throw new Error("unavailable");
  }
  return employerReadViewSchema.parse(await response.json());
}

/** /ask/:token: loads an employer's questions and sends each answer. */
export function EmployerReadScreen({ token }: { token: string }) {
  const [load, setLoad] = useState<Load>({ status: "loading" });
  useEffect(() => {
    let live = true;
    call(token).then(
      (view) => live && setLoad({ status: "ready", view }),
      () => live && setLoad({ status: "gone" }),
    );
    return () => {
      live = false;
    };
  }, [token]);
  const onAnswer = useCallback(
    async (answer: ReadAnswer) => {
      const view = await call(token, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(answer),
      });
      setLoad({ status: "ready", view });
    },
    [token],
  );
  if (load.status === "ready") {
    return <EmployerReadSheet view={load.view} onAnswer={onAnswer} />;
  }
  return (
    <main style={{ padding: 48 }}>
      {load.status === "loading" ? (
        <p aria-busy="true">Opening…</p>
      ) : (
        <p role="alert">This link has expired or was never issued.</p>
      )}
    </main>
  );
}
