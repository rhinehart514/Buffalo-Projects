"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import styles from "./Away.module.css";
import { awayFrom, awaySince, type AwayEvent } from "./awayModel";
import { ago } from "./modelShared";

/** Per viewer, per browser: a convenience, never the record of anything. */
const LOOKED_KEY = "bp:profile:away:looked";

function readLooked(): string | null {
  try {
    return window.localStorage.getItem(LOOKED_KEY);
  } catch {
    return null;
  }
}

function writeLooked(ms: number) {
  try {
    window.localStorage.setItem(LOOKED_KEY, String(ms));
  } catch {
    // Without storage the next visit starts from the last day. That is fine.
  }
}

function AwayLine({ event, nowMs }: { event: AwayEvent; nowMs: number }) {
  const [open, setOpen] = useState(false);
  const room = event.detail !== null;
  const detail = `away-${event.id}`;
  return (
    <li>
      <button
        type="button"
        className={styles["row"]}
        aria-expanded={room ? open : undefined}
        aria-controls={room ? detail : undefined}
        disabled={!room}
        style={room ? undefined : { cursor: "default" }}
        onClick={() => setOpen((on) => !on)}
      >
        <span className={styles["time"]}>{ago(event.at, nowMs)}</span>
        <span className={styles["what"]}>
          <span className={styles["who"]}>{event.who}</span> {event.what}
        </span>
        <span className={styles["source"]}>{event.source}</span>
        {room && open ? (
          <span id={detail} className={styles["detail"]}>
            {event.detail}
          </span>
        ) : null}
      </button>
    </li>
  );
}

/**
 * What happened since the owner last looked: the team agent's hand-offs and
 * what people did with what was sent, each line from one stored record. Gone
 * when there is nothing.
 */
export function Away({
  events,
  nowMs,
}: {
  events: readonly AwayEvent[];
  nowMs: number;
}) {
  // Known only in the browser; until then nothing is drawn.
  const [since, setSince] = useState<number | null>(null);
  const latest = useRef(nowMs);
  latest.current = nowMs;
  useEffect(() => {
    setSince(awayFrom(readLooked(), Date.now()));
    // Looked now, for next time. Written as the page is left or hidden, so
    // what is on screen stays until the visit is over.
    const mark = () => writeLooked(Date.now());
    const onHide = () => {
      if (document.visibilityState === "hidden") {
        mark();
      }
    };
    window.addEventListener("pagehide", mark);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", mark);
      document.removeEventListener("visibilitychange", onHide);
      mark();
    };
  }, []);
  const shown = useMemo(
    () => (since === null ? [] : awaySince(events, since)),
    [events, since],
  );
  if (shown.length === 0) {
    return null;
  }
  return (
    <section className={styles["away"]} aria-labelledby="away-heading">
      <h2 id="away-heading" className={styles["heading"]}>
        While you were away
      </h2>
      <ul className={styles["list"]}>
        {shown.map((event) => (
          <AwayLine key={event.id} event={event} nowMs={nowMs} />
        ))}
      </ul>
    </section>
  );
}
