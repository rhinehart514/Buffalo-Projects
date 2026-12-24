"use client";

import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";

import styles from "./Agents.module.css";
import type { AgentsApi } from "./agentsApi";

import { HeatGrid } from "@/components/patterns/Chart";
import { AgentPresence, BrandMark } from "@/components/patterns/Instrument";
import { SectionHead } from "@/components/patterns/PageHead";
import { StatusWord } from "@/components/ui/StatusWord";
import { Tooltip } from "@/components/ui/Tooltip";
import { Eye, PenLine } from "@/icons";
import { enter, MOTION } from "@/lib/animations";
import { agentMarkOf } from "@/profile/marks";
import type { AgentCall, AgentCallsView } from "@/projectRecord/agentsContract";
import { BUFFALO_TIME_ZONE } from "@/time/buffaloDate";
import { HOUR_MS } from "@/time/duration";

/*
 * The log (12/14): one row per record tool an agent called, newest on top,
 * read from what the MCP route wrote as each call answered. Above it a strip
 * of calls each hour for the last day, and the agents connected now (a call
 * in the last five minutes) with AgentPresence. While the page is open it
 * asks every few seconds what is new; new rows enter at the top.
 */

const HOURS = 24;
const POLL_MS = 5000;
/** An agent that called within this long is connected now. */
const NOW_MS = 5 * 60_000;
const SHOWN = 50;

const time = new Intl.DateTimeFormat("en-US", {
  timeZone: BUFFALO_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
});
const day = new Intl.DateTimeFormat("en-US", {
  timeZone: BUFFALO_TIME_ZONE,
  month: "short",
  day: "numeric",
});
const dayKey = new Intl.DateTimeFormat("en-CA", {
  timeZone: BUFFALO_TIME_ZONE,
});

/** "2:14 PM" today, "Dec 12, 2:14 PM" before. */
export function callTime(at: string, now: number): string {
  const ms = Date.parse(at);
  return dayKey.format(ms) === dayKey.format(now)
    ? time.format(ms)
    : `${day.format(ms)}, ${time.format(ms)}`;
}

interface Strip {
  /** The start of the hour the strip ends in. */
  readonly hourAt: number;
  readonly hours: readonly number[];
  readonly capped: boolean;
}

/** The strip moved on to the hour `now` is in, and new calls counted in. */
export function stripWith(
  strip: Strip,
  calls: readonly AgentCall[],
  now: number,
): Strip {
  const hourAt = Math.max(strip.hourAt, Math.floor(now / HOUR_MS) * HOUR_MS);
  const shift = Math.round((hourAt - strip.hourAt) / HOUR_MS);
  const hours = [
    ...strip.hours.slice(Math.min(HOURS, shift)),
    ...Array.from({ length: Math.min(HOURS, shift) }, () => 0),
  ];
  const start = hourAt - (HOURS - 1) * HOUR_MS;
  for (const call of calls) {
    const index = Math.floor((Date.parse(call.at) - start) / HOUR_MS);
    if (index >= 0 && index < HOURS) {
      hours[index] = (hours[index] ?? 0) + 1;
    }
  }
  return { hourAt, hours, capped: strip.capped };
}

function hourWords(hourAt: number, index: number): string {
  const start = hourAt - (HOURS - 1 - index) * HOUR_MS;
  return `${time.format(start)} to ${time.format(start + HOUR_MS)}`;
}

export function AgentLog({
  api,
  initial,
}: {
  api: AgentsApi;
  /** What GET /api/agents brought; null when the log failed to read. */
  initial: AgentCallsView | null;
}) {
  const reduce = useReducedMotion() ?? false;
  const [calls, setCalls] = useState<readonly AgentCall[]>(
    initial?.calls ?? [],
  );
  const [strip, setStrip] = useState<Strip>(() => ({
    hourAt: Date.parse(initial?.hourAt ?? new Date().toISOString()),
    hours: initial?.hours ?? Array.from({ length: HOURS }, () => 0),
    capped: initial?.hoursCapped ?? false,
  }));
  const [now, setNow] = useState(() => Date.now());
  const [failed, setFailed] = useState(initial === null);
  // Rows that arrived while the page was open, so only they slide in.
  const [arrived, setArrived] = useState<ReadonlySet<string>>(new Set());
  const known = useRef<Set<string>>(
    new Set(initial?.calls.map((call) => call.id) ?? []),
  );
  const cursor = useRef<string | null>(
    initial?.calls[0]?.at ?? initial?.at ?? null,
  );

  useEffect(() => {
    let stopped = false;
    const ask = async () => {
      if (document.visibilityState !== "visible") {
        return;
      }
      try {
        const read = await api.readCalls(cursor.current);
        if (stopped) {
          return;
        }
        const at = Date.parse(read.at);
        setNow(at);
        setFailed(false);
        if (read.hours) {
          // A full read (the first after a failure): it is the whole truth.
          cursor.current = read.calls[0]?.at ?? read.at;
          known.current = new Set(read.calls.map((call) => call.id));
          setCalls(read.calls);
          setStrip({
            hourAt: Date.parse(read.hourAt),
            hours: read.hours,
            capped: read.hoursCapped,
          });
          return;
        }
        setStrip((current) => stripWith(current, [], at));
        if (!read.calls.length) {
          return;
        }
        cursor.current = read.calls[0]?.at ?? cursor.current;
        const fresh = read.calls.filter((call) => !known.current.has(call.id));
        if (!fresh.length) {
          return;
        }
        for (const call of fresh) {
          known.current.add(call.id);
        }
        setStrip((current) => stripWith(current, fresh, at));
        setArrived((seen) => new Set([...seen, ...fresh.map((c) => c.id)]));
        setCalls((current) => [...fresh, ...current].slice(0, SHOWN));
      } catch {
        if (!stopped) {
          setFailed(true);
        }
      }
    };
    const timer = window.setInterval(() => void ask(), POLL_MS);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [api]);

  const connected = useMemo(() => {
    const latest = new Map<string, AgentCall>();
    for (const call of calls) {
      if (now - Date.parse(call.at) <= NOW_MS && !latest.has(call.agentId)) {
        latest.set(call.agentId, call);
      }
    }
    return [...latest.values()];
  }, [calls, now]);

  const total = strip.hours.reduce((a, b) => a + b, 0);
  const totalWords = `${total.toLocaleString("en-US")}${strip.capped ? "+" : ""}`;

  return (
    <section className={styles["log"]} aria-labelledby="agent-log">
      <SectionHead
        id="agent-log"
        title="What your agents did"
        aside={
          failed ? (
            <span className={styles["logNote"]} role="status">
              Not updating
            </span>
          ) : null
        }
      />
      {/* The strip waits for its first call: 24 empty squares say nothing. */}
      {total === 0 && calls.length === 0 ? null : (
        <div className={styles["logStrip"]}>
          <span className={styles["logStripValue"]}>
            {totalWords} {total === 1 ? "call" : "calls"} in 24 hours
          </span>
          <HeatGrid
            label={`Calls to your projects each hour for the last 24 hours: ${totalWords} in all.`}
            cells={[strip.hours]}
            height={12}
            tip={(_, hour) => ({
              when: hourWords(strip.hourAt, hour),
              value: `${(strip.hours[hour] ?? 0).toLocaleString("en-US")} ${strip.hours[hour] === 1 ? "call" : "calls"}`,
            })}
          />
        </div>
      )}
      {connected.length ? (
        <ul className={styles["logNow"]} aria-label="Connected now">
          {connected.map((call) => {
            const mark = agentMarkOf(call.agentName);
            return (
              <li key={call.agentId}>
                <AgentPresence
                  name={mark.name}
                  label={call.agentName}
                  focus={`connected now · ${call.words}`}
                />
              </li>
            );
          })}
        </ul>
      ) : null}
      {initial === null && calls.length === 0 ? (
        <p className={styles["note"]} role="alert">
          The log didn’t load. It tries again every few seconds.
        </p>
      ) : calls.length === 0 ? (
        <div className={styles["logEmpty"]}>
          <p className={styles["logEmptyTitle"]}>
            No agent has read your projects yet.
          </p>
          <p className={styles["note"]}>
            Add the address above to Claude, ChatGPT or Cursor.
          </p>
        </div>
      ) : (
        <ol className={styles["logRows"]} aria-label="Calls, newest first">
          <AnimatePresence initial={false}>
            {calls.map((call) => (
              <m.li
                key={call.id}
                layout={reduce ? false : "position"}
                variants={enter.resolve(reduce)}
                initial={arrived.has(call.id) ? "initial" : false}
                animate="animate"
                transition={MOTION.move.transition}
                data-failed={call.ok ? undefined : ""}
              >
                <LogRow call={call} now={now} />
              </m.li>
            ))}
          </AnimatePresence>
        </ol>
      )}
      {calls.length >= SHOWN ? (
        <p className={styles["logNote"]}>The newest {SHOWN} calls.</p>
      ) : null}
    </section>
  );
}

function LogRow({ call, now }: { call: AgentCall; now: number }) {
  const mark = agentMarkOf(call.agentName);
  const did = call.did === "read" ? "Read" : "Changed";
  return (
    <>
      <time className={styles["logTime"]} dateTime={call.at}>
        {callTime(call.at, now)}
      </time>
      <span className={styles["logWho"]}>
        <BrandMark name={mark.name} label={mark.label} size={16} />
        <span className={styles["logAgent"]}>{call.agentName}</span>
      </span>
      <span className={styles["logWords"]}>
        {call.words}
        {call.ok ? null : (
          <>
            {" "}
            <StatusWord status="failed" className={styles["logFailed"]}>
              Didn’t go through
            </StatusWord>
          </>
        )}
      </span>
      <span className={styles["logEnd"]}>
        <Tooltip label={did === "Read" ? "Only read" : "Changed a project"}>
          <span
            className={styles["glyph"]}
            data-did={call.did}
            role="img"
            aria-label={did === "Read" ? "Only read" : "Changed a project"}
          >
            {call.did === "read" ? (
              <Eye size={16} aria-hidden="true" />
            ) : (
              <PenLine size={16} aria-hidden="true" />
            )}
          </span>
        </Tooltip>
      </span>
    </>
  );
}
