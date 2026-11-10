"use client";

import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";

import styles from "./Instrument.module.css";
import { Key, Move } from "./parts";

import type { LinkView } from "@/exchanges/contracts";
import { geist, geistMono } from "@/fonts/geist";
import { cn } from "@/lib/utils";

const askedSchema = z.object({ url: z.string().url() });
const refusalSchema = z.object({ error: z.string() });

const DAY = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  timeZone: "America/New_York",
});

/** How long the page must be in front of someone before it counts as opened. */
const SEEN_AFTER_MS = 3000;

/**
 * What someone opens when a project is shared with them. No account and no
 * app around it: the project, who stands behind each line, and one field to
 * ask the sender something. It shows nothing else of the sender's.
 */
export function SharedProject({
  view,
  token,
}: {
  view: LinkView;
  token: string;
}) {
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [answerUrl, setAnswerUrl] = useState<string | null>(null);
  const base = `/api/exchanges/${encodeURIComponent(token)}`;
  const sent = view.moves.find((move) => move.did === "sent");
  const first = view.from.split(" ")[0] ?? view.from;

  useEffect(() => {
    // Counted only once the page has been on screen: a scanner that fetches
    // the address and leaves is not a person reading it.
    const timer = window.setTimeout(() => {
      if (document.visibilityState === "visible") {
        void fetch(`${base}/open`, { method: "POST" }).catch(() => undefined);
      }
    }, SEEN_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [base]);

  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setProblem(null);
    try {
      const response = await fetch(`${base}/ask`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: question.trim() }),
      });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const refused = refusalSchema.safeParse(body);
        setProblem(
          refused.success ? refused.data.error : "That didn’t go through.",
        );
        return;
      }
      setAnswerUrl(askedSchema.parse(body).url);
    } catch {
      setProblem("That didn’t go through. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={cn(styles["screen"], geist.variable, geistMono.variable)}>
      <main className={styles["outside"]}>
        <article className={styles["sheet"]}>
          <header className={styles["block"]}>
            <p className={styles["muted"]}>
              {view.from} sent you this{" "}
              {sent ? (
                <span className={styles["mono"]}>
                  {DAY.format(new Date(sent.at)).toLowerCase()}
                </span>
              ) : null}
            </p>
            <h1 className={styles["hero"]}>
              {view.project?.name ?? view.subject}
            </h1>
            {view.project?.sub ? (
              <p className={cn(styles["statement"], styles["muted"])}>
                {view.project.sub}
              </p>
            ) : null}
            {view.note ? <p className={styles["lead"]}>“{view.note}”</p> : null}
          </header>

          {view.project?.picture ? (
            <div className={styles["shot"]}>
              <div>
                <img
                  src={`${base}/picture`}
                  alt={`${view.project.name}, as its page shows it`}
                />
              </div>
            </div>
          ) : null}

          {view.project && view.project.facts.length > 0 ? (
            <ul className={styles["facts"]} aria-label="What stands behind it">
              {view.project.liveUrl ? (
                <li>
                  <a
                    href={`https://${view.project.liveUrl}`}
                    target="_blank"
                    rel="noreferrer"
                    className={styles["textMove"]}
                  >
                    {view.project.liveUrl}
                  </a>
                  <span className={styles["mono"]}>where it lives</span>
                </li>
              ) : null}
              {view.project.facts.map((fact) => (
                <li key={fact.says}>
                  <span>{fact.says}</span>
                  <span className={styles["mono"]}>
                    {fact.behind.toLowerCase()}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}

          {answerUrl ? (
            <div className={styles["block"]}>
              <p className={styles["statement"]}>Asked.</p>
              <p className={styles["muted"]}>
                Keep this link. {first}’s answer appears there.
              </p>
              <span className={styles["well"]}>
                <input
                  readOnly
                  value={answerUrl}
                  aria-label="Your link to the answer"
                  className={styles["linkField"]}
                  onFocus={(event) => event.currentTarget.select()}
                />
              </span>
            </div>
          ) : view.canAsk ? (
            <form
              className={styles["block"]}
              onSubmit={(event) => void ask(event)}
            >
              <label className={styles["field"]}>
                <input
                  required
                  maxLength={300}
                  placeholder={`Ask ${first} something`}
                  aria-label={`Ask ${first} something`}
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                />
                <Key>↵</Key>
              </label>
              <div className={styles["actions"]}>
                <Move
                  type="submit"
                  working={busy ? "Asking" : undefined}
                  disabled={!question.trim()}
                >
                  Ask
                </Move>
                {problem ? (
                  <span className={styles["mono"]} role="alert">
                    {problem.toLowerCase()}
                  </span>
                ) : null}
              </div>
            </form>
          ) : (
            <p className={styles["muted"]}>
              {view.from} is no longer sharing this.
            </p>
          )}
        </article>
        <p className={styles["mono"]}>
          you don’t need an account · {first.toLowerCase()} sees that you opened
          this · nothing else of theirs is shown
        </p>
      </main>
    </div>
  );
}
