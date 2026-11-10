"use client";

import Link from "next/link";
import { useState } from "react";

import type { HomeWallModel, PendingQuestion, SideNote } from "./contracts";
import styles from "./Workspace.module.css";

import { Plate } from "@/components/composition/Plate";
import { StackChart } from "@/components/composition/RecordMarks";
import { Button, ButtonLink } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

export type Answer = "yes" | "no";

/** One line of what's coming or in hand: label above, statement, a way in. */
function Note({ note }: { note: SideNote }) {
  return (
    <div className={styles["note"]}>
      <p className={cn(styles["label"], styles["muted"])}>{note.label}</p>
      <p className={styles["statement"]}>{note.statement}</p>
      {note.detail ? (
        <p className={cn(styles["meta"], styles["muted"])}>{note.detail}</p>
      ) : null}
      {note.action ? (
        <Link href={note.action.href} className={styles["noteLink"]}>
          {note.action.label}
        </Link>
      ) : null}
    </div>
  );
}

/**
 * Home. The one thing waiting on you fills the raised plate; beside it, what
 * is in motion and what your record can stand behind today, each statement
 * as strong as its last check. The month of work is the ground.
 */
export function HomeWall({
  model,
  onAnswer,
}: {
  model: HomeWallModel;
  /** Resolves when the answer has been acted on; rejects to keep the question. */
  onAnswer?: (
    question: PendingQuestion,
    answer: Answer,
  ) => Promise<void> | void;
}) {
  const [answered, setAnswered] = useState(0);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const question = model.questions[answered];
  const next = model.questions[answered + 1];
  // With nothing waiting, the work worth resuming takes the big plate.
  const resume = question ? undefined : model.pickUp;
  const notes = [
    model.withAgent,
    resume ? undefined : model.pickUp,
    model.night,
  ].filter((note): note is SideNote => Boolean(note));

  async function answer(choice: Answer) {
    if (!question || busy) {
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      await onAnswer?.(question, choice);
      setAnswered((count) => count + 1);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles["wall"]}>
      <Plate
        tone={question ? "raised" : "paper"}
        className={styles["question"]}
        aria-live="polite"
      >
        <p className={styles["label"]}>
          {question
            ? `Waiting on you · ${answered + 1} of ${model.questions.length}`
            : resume
              ? `Nothing is waiting on you · ${resume.label}`
              : model.connected
                ? "Nothing is waiting on you"
                : `Welcome, ${model.name.split(" ")[0] ?? model.name}`}
        </p>
        <h1 className={styles["poster"]}>
          {question
            ? question.question
            : resume
              ? resume.statement
              : model.connected
                ? "You’re clear."
                : "Bring your projects in."}
        </h1>
        {question ? (
          <div className={styles["stack"]}>
            <div className={styles["actions"]}>
              <Button
                size="lg"
                disabled={busy}
                onClick={() => void answer("yes")}
              >
                {question.yes}
              </Button>
              <Button
                size="lg"
                variant="secondary"
                disabled={busy}
                onClick={() => void answer("no")}
              >
                {question.no}
              </Button>
            </div>
            <div
              className={cn(styles["spread"], styles["meta"], styles["muted"])}
            >
              <span role={failed ? "alert" : undefined}>
                {failed
                  ? "That didn’t go through. Try again."
                  : question.context}
              </span>
              {next ? <span>Next: {next.question}</span> : null}
            </div>
          </div>
        ) : resume?.action ? (
          <div>
            <ButtonLink size="lg" render={<Link href={resume.action.href} />}>
              {resume.action.label}
            </ButtonLink>
          </div>
        ) : model.connected ? (
          <p className={cn(styles["meta"], styles["muted"])}>
            The nightly check asks here when something needs a yes.
          </p>
        ) : (
          <div className={styles["stack"]}>
            <p className={cn(styles["meta"], styles["muted"])}>
              Connect GitHub once. Every night your projects are re-read, and
              this page says what is still true.
            </p>
            <div>
              <ButtonLink size="lg" render={<Link href="/app/import" />}>
                Connect GitHub
              </ButtonLink>
            </div>
          </div>
        )}
      </Plate>

      <Plate tone="paper" className={styles["side"]}>
        {notes.length > 0 ? (
          <div className={styles["notes"]}>
            {notes.map((note) => (
              <Note key={note.label} note={note} />
            ))}
          </div>
        ) : null}
        <section aria-labelledby="stays-true" className={styles["stack"]}>
          <p id="stays-true" className={cn(styles["label"], styles["muted"])}>
            Stays true
          </p>
          <p className={styles["statement"]}>{model.staysTrue.statement}</p>
          {model.staysTrue.groups.map((group) => (
            <section key={group.about} className={styles["truthGroup"]}>
              <h2 className={styles["truthAbout"]}>{group.about}</h2>
              <ul className={styles["truths"]}>
                {group.lines.map((line) => (
                  <li
                    key={line.id}
                    className={styles["truth"]}
                    style={{ opacity: line.weight }}
                  >
                    <span className={line.holds ? undefined : styles["broken"]}>
                      {line.says}
                    </span>
                    <span className={cn(styles["meta"], styles["muted"])}>
                      {line.behind}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {model.staysTrue.more ? (
            <Link
              href={model.staysTrue.more.href}
              className={styles["noteLink"]}
            >
              {model.staysTrue.more.label}
            </Link>
          ) : null}
        </section>
      </Plate>

      <Plate tone="ink" as="footer" className={styles["ground"]}>
        <div>
          <p className={styles["statement"]}>{model.name}</p>
          <p className={cn(styles["meta"], styles["quiet"])}>
            {model.groundLine}
          </p>
        </div>
        <div className={styles["stack"]}>
          <StackChart
            series={model.series.map((count) =>
              Math.ceil(count / model.perSquare),
            )}
            width={1344}
            cell={6}
            gap={2}
            columnsPerDay={5}
            weekGap={0}
            latestDays={model.latestDays}
            label={model.groundLine}
            className={styles["skyline"]}
          />
          <div aria-hidden className={cn(styles["months"], styles["quiet"])}>
            {model.marks.map((mark, index) => (
              <span key={`${mark}-${index}`}>{mark}</span>
            ))}
          </div>
        </div>
      </Plate>
    </div>
  );
}
