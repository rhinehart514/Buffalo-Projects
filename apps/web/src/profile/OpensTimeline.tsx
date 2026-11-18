"use client";

import { useEffect, useState, type CSSProperties } from "react";

import { plural } from "./modelShared";
import b from "./ProjectBold.module.css";
import type { ProjectSend } from "./projectSends";
import type { Opener, PersonRef } from "./tableModel";

import { Button } from "@/components/ui/Button";
import { Face } from "@/components/ui/Face";
import { Icon } from "@/components/ui/Icon";

const DAY_MS = 86_400_000;
const MONTH_DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});

/** Who opened it on one day, and how many times each. */
interface DayOpens {
  readonly people: readonly { person: PersonRef; count: number }[];
}

/** Places every open on its day, counting back from now. Pure. */
export function opensByDay(
  openers: readonly Opener[],
  days: number,
  nowMs: number,
): DayOpens[] {
  const lanes = Array.from(
    { length: days },
    () => new Map<string, { person: PersonRef; count: number }>(),
  );
  for (const opener of openers) {
    for (const time of opener.times) {
      const back = Math.floor((nowMs - Date.parse(time)) / DAY_MS);
      const lane = lanes[days - 1 - back];
      if (back < 0 || !lane) {
        continue;
      }
      const key = opener.person.name;
      const seen = lane.get(key);
      lane.set(key, { person: opener.person, count: (seen?.count ?? 0) + 1 });
    }
  }
  return lanes.map((lane) => ({ people: [...lane.values()] }));
}

/**
 * Who it went to, and who opened it: every open is a face on the day it
 * happened, stacked when several land together, then one line per person it
 * was sent to: when, whether they opened it, and their link to copy again.
 * The project page draws it only once someone was sent it or opened it.
 */
export function OpensTimeline({
  openers,
  sends,
  days,
  nowMs,
  onCopy,
}: {
  openers: readonly Opener[];
  sends: readonly ProjectSend[];
  days: number;
  nowMs: number;
  /** Copies one person's own link again; rejects when it couldn't. */
  onCopy: (exchangeId: string) => Promise<void>;
}) {
  const lanes = opensByDay(openers, days, nowMs);
  const total = openers.reduce((sum, opener) => sum + opener.times.length, 0);
  const marks = lanes
    .map((_, index) => index)
    .filter((index) => index < days - 4 && (days - 1 - index) % 7 === 0);
  return (
    <section className={b["opened"]} aria-labelledby="project-opened">
      <div className={b["openedHead"]}>
        {/* Until someone opens it, each line already says "not opened yet". */}
        <h2 id="project-opened">
          {total > 0 ? "Who opened it" : "Who you sent it to"}
        </h2>
        {total > 0 ? (
          <span>
            {`${total} ${plural(total, "open")} in ${days} ${plural(days, "day")}`}
          </span>
        ) : null}
      </div>
      {total === 0 ? null : (
        <>
          <ol
            className={b["lane"]}
            style={{ "--days": days } as CSSProperties}
            aria-label={`Opens per day for ${days} days`}
          >
            {lanes.map((lane, index) => {
              const date = new Date(nowMs - (days - 1 - index) * DAY_MS);
              return (
                <li
                  key={index}
                  data-today={index === days - 1 ? "" : undefined}
                  data-empty={lane.people.length === 0 ? "" : undefined}
                  aria-label={`${MONTH_DAY.format(date)}: ${
                    lane.people.length === 0
                      ? "no opens"
                      : lane.people
                          .map(
                            ({ person, count }) =>
                              `${person.name} ${count} ${plural(count, "open")}`,
                          )
                          .join(", ")
                  }`}
                >
                  {lane.people.map(({ person, count }, at) => (
                    <span
                      key={person.name}
                      className={b["laneFace"]}
                      style={{ "--at": at } as CSSProperties}
                      title={`${person.name}: ${count} ${plural(count, "open")}, ${MONTH_DAY.format(date)}`}
                    >
                      <Face person={person} size={22} />
                      {count > 1 ? <i>{count}</i> : null}
                    </span>
                  ))}
                </li>
              );
            })}
          </ol>
          <div className={b["laneAxis"]} aria-hidden>
            {marks.map((index) => (
              <span
                key={index}
                style={{ left: `${((index + 0.5) / days) * 100}%` }}
              >
                {MONTH_DAY.format(
                  new Date(nowMs - (days - 1 - index) * DAY_MS),
                )}
              </span>
            ))}
            <span data-today="">today</span>
          </div>
        </>
      )}
      {sends.length > 0 ? (
        <ul className={b["sends"]}>
          {sends.map((send) => (
            <SendLine key={send.key} send={send} onCopy={onCopy} />
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function SendLine({
  send,
  onCopy,
}: {
  send: ProjectSend;
  onCopy: (exchangeId: string) => Promise<void>;
}) {
  const [state, setState] = useState<"idle" | "copying" | "copied">("idle");
  useEffect(() => {
    if (state !== "copied") {
      return undefined;
    }
    const timer = window.setTimeout(() => setState("idle"), 1500);
    return () => window.clearTimeout(timer);
  }, [state]);
  const { link } = send;
  return (
    <li data-waiting={send.opens === 0 ? "" : undefined}>
      <Face person={send.person} size={28} ring={send.fresh} />
      <span className={b["sendWho"]}>
        <b>{send.person.name}</b>
        <span>{send.sent ? `Sent ${send.sent}` : "Through your link"}</span>
      </span>
      <span
        className={b["sendState"]}
        data-opened={send.opens > 0 ? "" : undefined}
      >
        {send.opens > 0 && send.lastOpen
          ? `Opened ${send.opens === 1 ? "once" : `${send.opens} times`}, last ${MONTH_DAY.format(new Date(send.lastOpen))}`
          : "Not opened yet"}
      </span>
      {link ? (
        <Button
          variant="move-quiet"
          size="sm"
          disabled={state === "copying"}
          aria-label={`Copy ${send.person.name}’s link again`}
          onClick={() => {
            setState("copying");
            onCopy(link).then(
              () => setState("copied"),
              () => setState("idle"),
            );
          }}
        >
          <Icon name={state === "copied" ? "check" : "link"} size={14} />
          {state === "copied" ? "Copied" : "Copy their link"}
        </Button>
      ) : (
        <span />
      )}
    </li>
  );
}
