"use client";

// Exploration, not product code. One record; who is reading it is the lens.
// Home, Your record, the profile editor, profile preview and the slice are
// the same statements seen by different readers, so they become one surface.

import { useState } from "react";

import styles from "./RecordLens.module.css";

import { Plate } from "@/components/composition/Plate";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

export interface LensStatement {
  readonly id: string;
  readonly about: string;
  readonly says: string;
  readonly behind: string;
  readonly weight: number;
  readonly holds: boolean;
  /** For a reader lens: which of their asks this answers. */
  readonly answers?: string;
}

export interface Reader {
  readonly id: string;
  readonly name: string;
  readonly detail: string;
  /** What they read first. */
  readonly headline: string;
  readonly asksMissing: readonly string[];
  readonly closes: string;
  readonly sees: readonly string[];
}

export interface RecordLensModel {
  readonly person: string;
  readonly waiting: { readonly question: string; readonly context: string };
  readonly statements: readonly LensStatement[];
  readonly readers: readonly Reader[];
}

function Line({
  statement,
  aside,
  action,
}: {
  statement: LensStatement;
  aside?: string;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <li className={styles["line"]} style={{ opacity: statement.weight }}>
      <span className={styles["about"]}>{statement.about}</span>
      <span className={statement.holds ? undefined : styles["broken"]}>
        {statement.says}
      </span>
      <span className={styles["meta"]}>
        {statement.answers ? `${statement.answers} · ` : ""}
        {statement.behind}
      </span>
      {aside ? <span className={styles["seenBy"]}>{aside}</span> : null}
      {action ? (
        <button
          type="button"
          className={styles["move"]}
          onClick={action.onClick}
        >
          {action.label}
        </button>
      ) : null}
    </li>
  );
}

export function RecordLens({
  model,
  initialLens = "you",
}: {
  model: RecordLensModel;
  initialLens?: string;
}) {
  const [lens, setLens] = useState(initialLens);
  const [sees, setSees] = useState<Record<string, Set<string>>>(() =>
    Object.fromEntries(
      model.readers.map((reader) => [reader.id, new Set(reader.sees)]),
    ),
  );
  const reader = model.readers.find((item) => item.id === lens);
  const first = model.person.split(" ")[0] ?? model.person;

  function toggle(readerId: string, statementId: string) {
    setSees((current) => {
      const next = new Set(current[readerId]);
      if (next.has(statementId)) {
        next.delete(statementId);
      } else {
        next.add(statementId);
      }
      return { ...current, [readerId]: next };
    });
  }

  function readersOf(statementId: string): string {
    const names = model.readers
      .filter((item) => sees[item.id]?.has(statementId))
      .map((item) => item.name);
    return names.length > 0 ? names.join(", ") : "Only you";
  }

  return (
    <div className={styles["lens"]}>
      <nav aria-label="Who is reading" className={styles["readers"]}>
        <span className={styles["meta"]}>Read as</span>
        {[{ id: "you", name: "You", detail: "" }, ...model.readers].map(
          (item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={lens === item.id}
              className={cn(
                styles["reader"],
                lens === item.id && styles["current"],
              )}
              onClick={() => setLens(item.id)}
            >
              {item.name}
              {item.detail ? (
                <span className={styles["meta"]}> {item.detail}</span>
              ) : null}
            </button>
          ),
        )}
      </nav>

      {reader ? (
        <>
          <Plate tone="raised" className={styles["first"]}>
            <p className={styles["meta"]}>
              What {reader.name} reads first · {reader.closes}
            </p>
            <h1 className={styles["headline"]}>{reader.headline}</h1>
          </Plate>
          <div className={styles["sides"]}>
            <section aria-labelledby="they-read">
              <p id="they-read" className={styles["label"]}>
                They read
              </p>
              <ul className={styles["lines"]}>
                {model.statements
                  .filter((item) => sees[reader.id]?.has(item.id))
                  .map((item) => (
                    <Line
                      key={item.id}
                      statement={item}
                      action={{
                        label: "Take it out",
                        onClick: () => toggle(reader.id, item.id),
                      }}
                    />
                  ))}
                {reader.asksMissing.map((ask) => (
                  <li key={ask} className={styles["line"]}>
                    <span className={styles["about"]}>Not in the record</span>
                    <span>{ask}</span>
                  </li>
                ))}
              </ul>
            </section>
            <section aria-labelledby="they-dont" className={styles["away"]}>
              <p id="they-dont" className={styles["label"]}>
                They don’t
              </p>
              <ul className={styles["lines"]}>
                {model.statements
                  .filter((item) => !sees[reader.id]?.has(item.id))
                  .map((item) => (
                    <Line
                      key={item.id}
                      statement={{ ...item, weight: 0.55 }}
                      action={{
                        label: "Show them",
                        onClick: () => toggle(reader.id, item.id),
                      }}
                    />
                  ))}
              </ul>
            </section>
          </div>
        </>
      ) : (
        <>
          <Plate tone="raised" className={styles["first"]}>
            <p className={styles["meta"]}>
              Waiting on you · {model.waiting.context}
            </p>
            <h1 className={styles["headline"]}>{model.waiting.question}</h1>
            <div className={styles["actions"]}>
              <Button size="lg">Hand it to your agent</Button>
              <Button size="lg" variant="secondary">
                Not now
              </Button>
            </div>
          </Plate>
          <section aria-labelledby="whole">
            <p id="whole" className={styles["label"]}>
              Everything your record says about {first}, and who reads each line
            </p>
            <ul className={styles["lines"]}>
              {model.statements.map((item) => (
                <Line
                  key={item.id}
                  statement={item}
                  aside={readersOf(item.id)}
                />
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
