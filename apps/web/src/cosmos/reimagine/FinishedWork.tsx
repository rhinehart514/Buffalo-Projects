"use client";

// Exploration. Home shows the work that was done for you, as the work itself:
// the application text, the fix, the post. You read the real thing and send
// it, change it, or drop it. No status about the work.

import { useEffect, useState } from "react";

import styles from "./FinishedWork.module.css";

import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

export interface Evidence {
  readonly claim: string;
  readonly proof: string;
  readonly href: string;
}

export interface FinishedItem {
  readonly id: string;
  /** Short line for the queue. */
  readonly line: string;
  /** Who it goes to, or where it lands. */
  readonly to: string;
  readonly why: string;
  readonly title: string;
  readonly body: readonly string[];
  readonly evidence: readonly Evidence[];
  readonly gaps?: string;
  readonly send: string;
}

type Outcome = "sent" | "dropped";

export function FinishedWork({
  items,
  doneOvernight,
}: {
  items: readonly FinishedItem[];
  doneOvernight: string;
}) {
  const [index, setIndex] = useState(0);
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});
  const item = items[index];

  function decide(outcome: Outcome) {
    if (!item) {
      return;
    }
    setOutcomes((current) => ({ ...current, [item.id]: outcome }));
    setIndex((current) => current + 1);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (event.key === "Enter") {
        decide("sent");
      } else if (event.key === "Backspace") {
        decide("dropped");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className={styles["page"]}>
      <header className={styles["head"]}>
        <p className={styles["meta"]}>{doneOvernight}</p>
      </header>

      <div className={styles["body"]}>
        {item ? (
          <article className={styles["doc"]} aria-live="polite">
            <p className={styles["meta"]}>
              {index + 1} of {items.length} · {item.why}
            </p>
            <p className={styles["to"]}>To {item.to}</p>
            <h1 className={styles["title"]}>{item.title}</h1>
            <div
              className={styles["text"]}
              contentEditable
              suppressContentEditableWarning
            >
              {item.body.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
            <ul className={styles["evidence"]}>
              {item.evidence.map((entry) => (
                <li key={entry.claim}>
                  <span>{entry.claim}</span>
                  <a href={entry.href} className={styles["proof"]}>
                    {entry.proof}
                  </a>
                </li>
              ))}
            </ul>
            {item.gaps ? <p className={styles["gaps"]}>{item.gaps}</p> : null}
            <div className={styles["actions"]}>
              <Button size="lg" onClick={() => decide("sent")}>
                {item.send}
              </Button>
              <Button
                size="lg"
                variant="secondary"
                onClick={() => decide("dropped")}
              >
                Not this one
              </Button>
              <span className={styles["meta"]}>
                Enter sends · Backspace drops · click the text to change it
              </span>
            </div>
          </article>
        ) : (
          <article className={styles["doc"]}>
            <h1 className={styles["title"]}>That’s everything for today.</h1>
            <p className={styles["meta"]}>
              {
                Object.values(outcomes).filter((value) => value === "sent")
                  .length
              }{" "}
              sent. The next batch is ready tomorrow morning.
            </p>
          </article>
        )}

        <ol className={styles["queue"]} aria-label="Today">
          {items.map((entry, position) => (
            <li
              key={entry.id}
              className={cn(
                styles["queued"],
                position === index && styles["now"],
                outcomes[entry.id] && styles["done"],
              )}
            >
              <button type="button" onClick={() => setIndex(position)}>
                <span>{entry.line}</span>
                <span className={styles["meta"]}>
                  {outcomes[entry.id] === "sent"
                    ? "Sent"
                    : outcomes[entry.id] === "dropped"
                      ? "Dropped"
                      : entry.to}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
