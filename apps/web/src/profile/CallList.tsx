"use client";

import { AnimatePresence, m } from "motion/react";
import { useState, useSyncExternalStore } from "react";

import { CallDetail } from "./CallDetail";
import styles from "./Instrument.module.css";
import { FLOAT } from "./parts";
import start from "./Start.module.css";
import type { CallRow, TableModel } from "./tableModel";
import type { ProfileActions } from "./useProfile";

const NARROW = "(max-width: 560px)";

/** True on a phone-width screen, where a two-week track can't hold a title. */
export function useNarrow(): boolean {
  return useSyncExternalStore(
    (changed) => {
      const query = window.matchMedia(NARROW);
      query.addEventListener("change", changed);
      return () => query.removeEventListener("change", changed);
    },
    () => window.matchMedia(NARROW).matches,
    () => false,
  );
}

export const DAY = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  timeZone: "America/New_York",
});

export const KIND_WORD: Record<CallRow["kind"], string> = {
  job: "Role",
  event: "Event",
  rule: "Way in",
};

/**
 * Calls as a dated list: the day (or what it is), the whole title, who and
 * where, and where it stands. Pressing one opens what can be done about it.
 */
export function CallList({
  calls,
  model,
  actions,
}: {
  calls: readonly CallRow[];
  model: TableModel;
  actions: ProfileActions;
}) {
  const [open, setOpen] = useState<string | null>(null);
  // A dated list reads by date: kinds keep the order that serves the person,
  // and within a kind the soonest comes first.
  const kinds = [...new Set(calls.map((call) => call.kind))];
  const dated = calls
    .map((call, index) => ({ call, index }))
    .sort(
      (a, b) =>
        kinds.indexOf(a.call.kind) - kinds.indexOf(b.call.kind) ||
        (a.call.closes ?? "").localeCompare(b.call.closes ?? "") ||
        a.index - b.index,
    )
    .map(({ call }) => call);
  return (
    <ol className={start["calls"]} aria-label="Your calls">
      {dated.map((call) => {
        const shown = open === call.id;
        const from =
          call.kind === "event" ? call.from.split(" · ")[0] : call.from;
        return (
          <li key={call.id} data-lane-id={call.id}>
            <button
              type="button"
              className={start["call"]}
              aria-expanded={shown}
              onClick={() => setOpen(shown ? null : call.id)}
            >
              <span className={start["when"]}>
                {call.closes
                  ? DAY.format(new Date(`${call.closes}T17:00:00Z`))
                  : KIND_WORD[call.kind]}
              </span>
              <span className={start["what"]}>
                <span>{call.name}</span>
                <span className={start["quiet"]}>
                  {[from, call.place].filter(Boolean).join(" · ")}
                </span>
              </span>
              <span className={start["state"]} data-tone={call.state.tone}>
                {call.score
                  ? `${call.score.met} of ${call.score.of}`
                  : call.state.word}
              </span>
            </button>
            <AnimatePresence initial={false}>
              {shown ? (
                <m.div className={styles["laneBody"]} {...FLOAT}>
                  <CallDetail call={call} model={model} actions={actions} />
                </m.div>
              ) : null}
            </AnimatePresence>
          </li>
        );
      })}
    </ol>
  );
}
