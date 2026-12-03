"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  ANSWER_LABELS,
  answerLine,
  EMPLOYER_ANSWERS,
  type EmployerAnswer,
} from "../employerAnswer";
import type { EmployerReadView } from "../employerRead";

import styles from "./EmployerReadScreen.module.css";

import { FormPage } from "@/components/patterns/FormPage";
import { Button } from "@/components/ui/Button";
import { ClientRequestError, clientRequest } from "@/lib/http/clientRequest";

type Answers = Record<string, EmployerAnswer | null>;

/** What the person has chosen on this screen, starting from what is already published. */
const startingAnswers = (view: EmployerReadView): Answers =>
  Object.fromEntries(
    view.questions.map((question) => [question.key, question.answer]),
  );

const todayIso = () => new Date().toISOString();

/**
 * What an employer sees from its private link: a few of its roles, one tap
 * each. Keys 1, 2 and 3 answer the row you are on; j and k move. Each answer
 * shows the exact line job seekers will read. Nothing is public until Publish.
 */
export function EmployerReadSheet({
  view,
  onPublish,
  onClaim,
}: {
  readonly view: EmployerReadView;
  readonly onPublish: (answers: Answers) => Promise<EmployerReadView>;
  /** Puts the person who answered on the Organization's page. */
  readonly onClaim?: () => Promise<ClaimResult>;
}) {
  const [current, setCurrent] = useState(view);
  const [answers, setAnswers] = useState<Answers>(() => startingAnswers(view));
  const [expanded, setExpanded] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [phase, setPhase] = useState<
    "idle" | "sending" | "published" | "failed"
  >("idle");
  const rows = useRef<(HTMLLIElement | null)[]>([]);
  const list = useRef<HTMLOListElement>(null);

  // A stable list keeps the keyboard listener below from re-subscribing on
  // every render.
  const questions = useMemo(
    () =>
      expanded ? current.questions : current.questions.slice(0, current.asked),
    [expanded, current],
  );
  const hidden = current.questions.length - questions.length;

  const published = useMemo(() => startingAnswers(current), [current]);
  const changes = useMemo(
    () => current.questions.filter((q) => answers[q.key] !== published[q.key]),
    [answers, published, current.questions],
  );

  const answer = useCallback(
    (index: number, choice: EmployerAnswer) => {
      const key = questions[index]?.key;
      if (key === undefined) {
        return;
      }
      setAnswers((now) => ({
        ...now,
        [key]: now[key] === choice ? null : choice,
      }));
      setPhase("idle");
    },
    [questions],
  );

  const move = useCallback(
    (to: number) => {
      const next = Math.max(0, Math.min(questions.length - 1, to));
      setCursor(next);
      rows.current[next]?.querySelector("button")?.focus();
    },
    [questions.length],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        target?.closest("input, textarea, select, [contenteditable]")
      ) {
        return;
      }
      const inside = target?.closest("li");
      const at = inside ? rows.current.indexOf(inside) : cursor;
      const choice = ["1", "2", "3"].indexOf(event.key);
      if (choice >= 0) {
        event.preventDefault();
        answer(at, EMPLOYER_ANSWERS[choice]!);
        move(at + 1);
      } else if (event.key === "j" || (inside && event.key === "ArrowDown")) {
        event.preventDefault();
        move(at + 1);
      } else if (event.key === "k" || (inside && event.key === "ArrowUp")) {
        event.preventDefault();
        move(at - 1);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [answer, cursor, move]);

  async function publish() {
    setPhase("sending");
    try {
      const next = await onPublish(
        Object.fromEntries(changes.map((q) => [q.key, answers[q.key] ?? null])),
      );
      setCurrent(next);
      setAnswers(startingAnswers(next));
      setPhase("published");
    } catch {
      setPhase("failed");
    }
  }

  const name = current.organizationName;
  const asked = current.asked;
  const hasAnswered = current.questions.some((q) => q.answer !== null);
  return (
    <div>
      <header className={styles["head"]}>
        <h1>
          {asked === 1
            ? `Is this ${name} role still open?`
            : `Are these ${asked} ${name} roles still open?`}
        </h1>
        <p>
          Nothing is public until you publish. Answers show for{" "}
          {current.askAgainDays} days, then we ask again.
        </p>
      </header>

      <ol ref={list} className={styles["list"]}>
        {questions.map((question, index) => {
          const chosen = answers[question.key] ?? null;
          const date =
            chosen && chosen === published[question.key]
              ? (question.answeredAt ?? todayIso())
              : todayIso();
          return (
            <li
              key={question.key}
              ref={(node) => {
                rows.current[index] = node;
              }}
              className={styles["item"]}
              data-answered={chosen ? "" : undefined}
              data-cursor={index === cursor ? "" : undefined}
            >
              <div className={styles["role"]}>
                <p className={styles["roleTitle"]}>{question.title}</p>
                <p className={styles["line"]}>
                  {chosen ? answerLine(name, chosen, date) : question.why}
                </p>
              </div>
              <div
                className={styles["choices"]}
                role="group"
                aria-label={`Answer for ${question.title}`}
              >
                {EMPLOYER_ANSWERS.map((choice, number) => (
                  <Button
                    variant="surface"
                    key={choice}
                    type="button"
                    className={styles["choice"]}
                    aria-pressed={chosen === choice}
                    onFocus={() => setCursor(index)}
                    onClick={() => answer(index, choice)}
                  >
                    <kbd aria-hidden="true">{number + 1}</kbd>
                    {ANSWER_LABELS[choice]}
                  </Button>
                ))}
              </div>
            </li>
          );
        })}
      </ol>
      {hidden > 0 ? (
        <Button
          variant="surface"
          type="button"
          className={styles["more"]}
          onClick={() => setExpanded(true)}
        >
          {hidden} more, if you have a minute
        </Button>
      ) : null}

      <footer className={styles["foot"]}>
        <p role="status" className={styles["status"]}>
          {phase === "published"
            ? `Published. It shows on ${name}’s page, dated today.`
            : phase === "failed"
              ? "That didn’t go through. Try again."
              : changes.length === 0
                ? null
                : `${changes.length} ${changes.length === 1 ? "change" : "changes"}`}
        </p>
        <Button
          variant="primary"
          disabled={changes.length === 0 || phase === "sending"}
          status={phase === "sending" ? "pending" : undefined}
          onClick={() => void publish()}
        >
          Publish
        </Button>
      </footer>
      {onClaim && hasAnswered ? (
        <TakeThePage name={name} onClaim={onClaim} />
      ) : null}
    </div>
  );
}

export type ClaimResult =
  | { readonly kind: "done"; readonly message: string; readonly href: string }
  | { readonly kind: "sign-in" }
  | { readonly kind: "refused"; readonly message: string };

/** After answering: one step to put your name on the Organization's page. */
function TakeThePage({
  name,
  onClaim,
}: {
  readonly name: string;
  readonly onClaim: () => Promise<ClaimResult>;
}) {
  const [result, setResult] = useState<ClaimResult | null>(null);
  const [busy, setBusy] = useState(false);
  async function claim() {
    setBusy(true);
    try {
      setResult(await onClaim());
    } catch {
      setResult({
        kind: "refused",
        message: "That didn’t go through. Try again.",
      });
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={styles["take"]} aria-live="polite">
      <div>
        <p className={styles["takeTitle"]}>Is this your page to keep?</p>
        <p className={styles["line"]}>
          You answered for {name}. Put your name on its page and the next
          question comes straight to you.
        </p>
      </div>
      {result?.kind === "done" ? (
        <p className={styles["status"]}>
          {result.message} <a href={result.href}>Open {name}’s page</a>
        </p>
      ) : result?.kind === "sign-in" ? (
        <p className={styles["status"]}>
          <a
            href={`/signin?redirect=${encodeURIComponent(window.location.pathname)}`}
          >
            Sign in with your work email
          </a>{" "}
          and come back to this link.
        </p>
      ) : (
        <div className={styles["takeAct"]}>
          {result?.kind === "refused" ? (
            <p className={styles["status"]} role="alert">
              {result.message}
            </p>
          ) : null}
          <Button
            variant="surface"
            disabled={busy}
            status={busy ? "pending" : undefined}
            onClick={() => void claim()}
          >
            Put my name on {name}
          </Button>
        </div>
      )}
    </section>
  );
}

/** /ask/:token: the screen, publishing through the page's own endpoint. */
export function EmployerReadScreen({
  token,
  initial,
}: {
  readonly token: string;
  readonly initial: EmployerReadView;
}) {
  const onPublish = useCallback(
    async (answers: Answers): Promise<EmployerReadView> => {
      const response = await fetch(`/api/ask/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      if (!response.ok) {
        throw new Error("unavailable");
      }
      // SAFETY: our own route returns this shape.
      return ((await response.json()) as { view: EmployerReadView }).view;
    },
    [token],
  );
  const onClaim = useCallback(async (): Promise<ClaimResult> => {
    try {
      const done = await clientRequest<{ message: string; href: string }>(
        `/api/ask/${encodeURIComponent(token)}/claim`,
        { method: "POST" },
      );
      return { kind: "done", message: done.message, href: done.href };
    } catch (error) {
      if (error instanceof ClientRequestError && error.status === 401) {
        return { kind: "sign-in" };
      }
      return {
        kind: "refused",
        message:
          error instanceof ClientRequestError
            ? error.message
            : "That didn’t go through. Try again.",
      };
    }
  }, [token]);
  return (
    <FormPage variant="band" align="top" maxWidth={768}>
      <EmployerReadSheet
        view={initial}
        onPublish={onPublish}
        onClaim={onClaim}
      />
    </FormPage>
  );
}
