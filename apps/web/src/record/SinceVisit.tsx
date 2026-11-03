"use client";

import { useEffect, useState } from "react";

import { dayLabel, describeAge } from "./freshness";
import type { RecordEvent } from "./personPulse";
import { visitRecord, type SinceVisitResult } from "./visitMemory";

/**
 * "Since you were here": what changed in this Record since this browser last
 * opened it. Renders nothing on a first visit or when nothing changed, and
 * nothing on the server, so a sent link never shows another reader's history.
 */
export function SinceVisit({
  recordKey,
  events,
  className,
  listClassName,
}: {
  /** "person:<handle>" or "organization:<slug>". */
  recordKey: string;
  events: readonly RecordEvent[];
  className?: string;
  listClassName?: string;
}) {
  const [result, setResult] = useState<SinceVisitResult | null>(null);

  useEffect(() => {
    try {
      setResult(
        visitRecord(
          recordKey,
          events,
          Date.now(),
          window.localStorage,
          window.sessionStorage,
        ),
      );
    } catch {
      // Storage can be blocked; the Record reads the same without this.
      setResult(null);
    }
  }, [recordKey, events]);

  if (!result || result.since === null || result.fresh.length === 0) {
    return null;
  }
  const shown = result.fresh.slice(0, 4);
  const more = result.fresh.length - shown.length;
  const now = Date.now();
  const when = describeAge(result.since, now);
  return (
    <section className={className} aria-label="Since your last visit">
      <p>Since you were here{when ? ` on ${when.date}` : ""}:</p>
      <ul className={listClassName}>
        {shown.map((event) => (
          <li key={event.id}>
            {event.label}, {dayLabel(event.at, now)}
          </li>
        ))}
      </ul>
      {more > 0 ? <p>and {more} more</p> : null}
    </section>
  );
}
