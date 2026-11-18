"use client";

import { m } from "motion/react";
import { useEffect, useRef, useState } from "react";

import type { PaperRow } from "./contracts";
import styles from "./Instrument.module.css";
import { useReturnFocus } from "./parts";
import type { CallRow } from "./tableModel";
import type { ProfileActions } from "./useProfile";

import { FLOAT } from "@/components/motion/float";
import { say } from "@/components/patterns/Say/say";
import { Check } from "@/components/ui/Check";
import { Key } from "@/components/ui/Key";
import { PAPER_WORDS, type HeldChange } from "@/papers/contracts";

/** How long a typed date waits for the next key before it is saved. */
const DATE_SETTLES_MS = 450;

/** The day a paper runs out, if it does. Saved once the person stops typing. */
function GoodUntil({
  paper,
  onChange,
}: {
  paper: PaperRow;
  onChange: (day: string | undefined) => void;
}) {
  const [draft, setDraft] = useState(paper.goodUntil ?? "");
  const saved = paper.goodUntil ?? "";
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });
  useEffect(() => {
    if (draft === saved) {
      return undefined;
    }
    const timer = window.setTimeout(
      () => latest.current(draft || undefined),
      DATE_SETTLES_MS,
    );
    return () => window.clearTimeout(timer);
  }, [draft, saved]);
  return (
    <label className={styles["until"]}>
      <span className={styles["mono"]}>good until</span>
      <input
        type="date"
        className={styles["dateField"]}
        aria-label={`${paper.name}, good until`}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          if (draft !== saved) {
            onChange(draft || undefined);
          }
        }}
      />
    </label>
  );
}

/**
 * The papers one door asks for, opened in place under its row. Each is a
 * check: you say you hold it, and until when if it runs out. Nothing is
 * uploaded and no number is asked for. A paper is held once, however many
 * doors ask for it, so ticking it here changes every door.
 */
export function PaperPanel({
  call,
  actions,
  onClose,
}: {
  call: CallRow;
  actions: ProfileActions;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useReturnFocus(panel);
  const door = call.door;

  useEffect(() => {
    panel.current
      ?.querySelector<HTMLElement>(
        "[role='checkbox']:not([aria-checked='true'])",
      )
      ?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    function onDown(event: MouseEvent) {
      if (
        event.target instanceof Node &&
        !panel.current?.parentElement?.contains(event.target)
      ) {
        onClose();
      }
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onDown);
    };
  }, [onClose]);

  if (!door) {
    return null;
  }

  function hold(paper: PaperRow, to: HeldChange, text: string) {
    // What it was before, so Undo puts back a paper that had run out as well.
    const before: HeldChange = paper.said
      ? { goodUntil: paper.goodUntil }
      : false;
    // The table has already changed; Undo is offered at once, and a save that
    // fails says so and the next read puts everything back.
    say({
      text,
      undo: () => void actions.hold(paper.kind, before).catch(() => undefined),
    });
    actions.hold(paper.kind, to).catch(() =>
      say({
        text: "Couldn’t save that paper. Nothing changed. Try again.",
        keep: true,
        irreversible: true,
      }),
    );
  }

  return (
    <m.div
      ref={panel}
      className={styles["panel"]}
      role="dialog"
      aria-label={`Papers for ${call.name}`}
      {...FLOAT}
    >
      <p className={styles["statement"]}>
        <span
          key={door.lead.word}
          className={styles["swap"]}
          data-tone={door.lead.tone}
        >
          {door.lead.word}
        </span>
      </p>
      <ul className={styles["papers"]} aria-label="Papers it asks for">
        {door.papers.map((paper) => (
          <li key={paper.kind} className={styles["paper"]}>
            <button
              type="button"
              role="checkbox"
              aria-checked={paper.held}
              className={styles["paperHit"]}
              onClick={() =>
                paper.held
                  ? hold(
                      paper,
                      false,
                      `Noted. You don’t hold ${PAPER_WORDS[paper.kind].inline}.`,
                    )
                  : hold(
                      paper,
                      {},
                      `Noted. You hold ${PAPER_WORDS[paper.kind].inline}.`,
                    )
              }
            >
              <Check state={paper.held ? "on" : "off"} />
              <span className={styles["paperText"]}>
                <span className={styles["lead"]}>{paper.name}</span>
                <span className={styles["mono"]}>{paper.what}</span>
              </span>
            </button>
            <span
              key={paper.word}
              className={`${styles["word"]} ${styles["swap"]}`}
              data-tone={paper.tone}
            >
              {paper.word}
            </span>
            {paper.said ? (
              <GoodUntil
                key={paper.goodUntil ?? ""}
                paper={paper}
                onChange={(day) =>
                  void actions.hold(paper.kind, { goodUntil: day }).catch(() =>
                    say({
                      text: "Couldn’t save that date. Nothing changed. Try again.",
                      keep: true,
                      irreversible: true,
                    }),
                  )
                }
              />
            ) : null}
          </li>
        ))}
      </ul>
      <div className={styles["actions"]}>
        <button type="button" className={styles["quiet"]} onClick={onClose}>
          Close
          <Key>esc</Key>
        </button>
      </div>
    </m.div>
  );
}
