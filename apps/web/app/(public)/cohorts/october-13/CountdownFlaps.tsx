"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";

import styles from "./October13.module.css";

// The drum each tile spins through, in board order.
const DRUM = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:";
const TICK_MS = 60;
const STAGGER_MS = 45;
// A tile spins at most this many characters before landing.
const MAX_SPIN = 9;
// How long the board has to be in view before it starts counting down.
const DWELL_MS = 4000;
const HOLD_MS = 7000;

const two = (value: number) => String(value).padStart(2, "0");

/** Time to the next night, written to fit the date's ten tiles. */
function countdown(startsAt: number, endsAt: number, now: number) {
  if (now >= startsAt && now < endsAt) {
    return "DOORS OPEN";
  }
  const left = Math.max(0, startsAt - now);
  const minutes = Math.floor(left / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days > 0) {
    return `IN ${two(days)}D ${two(hours)}H`;
  }
  if (hours > 0) {
    return `IN ${two(hours)}H ${two(minutes % 60)}M`;
  }
  return `IN ${two(minutes)}M ${two(Math.floor(left / 1000) % 60)}S`;
}

/** The next character a tile shows on its way from `from` to `to`. */
function spin(from: string, to: string) {
  const start = DRUM.indexOf(from);
  const end = DRUM.indexOf(to);
  if (start < 0 || end < 0) {
    return to;
  }
  const distance = (end - start + DRUM.length) % DRUM.length;
  return distance > MAX_SPIN
    ? (DRUM[(end - MAX_SPIN + DRUM.length) % DRUM.length] ?? to)
    : (DRUM[(start + 1) % DRUM.length] ?? to);
}

interface Tiles {
  chars: string[];
  // Flips per tile; keys the character so each flip replays its animation.
  flips: number[];
}

/**
 * The board's big row. It renders the date, and once it has been watched for
 * a few seconds it spins through to a live countdown and back, like a split-
 * flap board cycling messages. Decorative: the date is read from the sr-only
 * text beside it.
 */
export function CountdownFlaps({
  date,
  startsAt,
  endsAt,
}: {
  date: string;
  startsAt: number;
  endsAt: number;
}) {
  const [tiles, setTiles] = useState<Tiles>(() => ({
    chars: [...date],
    flips: [...date].map(() => 0),
  }));
  const target = useRef([...date]);
  const startAt = useRef([...date].map(() => 0));
  const row = useRef<HTMLSpanElement>(null);

  const flipTo = useCallback(
    (text: string) => {
      const now = performance.now();
      target.current = [...text.padEnd(date.length).slice(0, date.length)];
      startAt.current = target.current.map(
        (_, index) => now + index * STAGGER_MS,
      );
    },
    [date],
  );

  const step = useCallback(() => {
    const now = performance.now();
    setTiles((previous) => {
      let moved = false;
      const chars = previous.chars.map((char, index) => {
        const goal = target.current[index] ?? char;
        if (char === goal || now < (startAt.current[index] ?? 0)) {
          return char;
        }
        moved = true;
        return spin(char, goal);
      });
      if (!moved) {
        return previous;
      }
      return {
        chars,
        flips: previous.flips.map((count, index) =>
          chars[index] === previous.chars[index] ? count : count + 1,
        ),
      };
    });
  }, []);

  useEffect(() => {
    const element = row.current;
    if (
      !element ||
      !("IntersectionObserver" in window) ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    let phase: ReturnType<typeof setTimeout> | undefined;
    let clock: ReturnType<typeof setInterval> | undefined;
    let ticker: ReturnType<typeof setInterval> | undefined;

    const showDate = () => {
      clearInterval(clock);
      flipTo(date);
      phase = setTimeout(showCountdown, HOLD_MS);
    };
    const showCountdown = () => {
      const update = () => flipTo(countdown(startsAt, endsAt, Date.now()));
      update();
      clock = setInterval(update, 1000);
      phase = setTimeout(showDate, HOLD_MS);
    };
    const start = () => {
      if (ticker) {
        return;
      }
      ticker = setInterval(step, TICK_MS);
      phase = setTimeout(showCountdown, DWELL_MS);
    };
    const stop = () => {
      clearTimeout(phase);
      clearInterval(clock);
      clearInterval(ticker);
      ticker = undefined;
      // Leave the board on the date, so returning restarts the dwell cleanly.
      target.current = [...date];
      setTiles((previous) => ({ chars: [...date], flips: previous.flips }));
    };

    let inView = false;
    const sync = () => (inView && !document.hidden ? start() : stop());
    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = Boolean(entry?.isIntersecting);
        sync();
      },
      { threshold: 0.6 },
    );
    observer.observe(element);
    document.addEventListener("visibilitychange", sync);

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      clearTimeout(phase);
      clearInterval(clock);
      clearInterval(ticker);
    };
  }, [date, startsAt, endsAt, flipTo, step]);

  return (
    <span ref={row} className={styles["flaps"]} aria-hidden="true">
      {tiles.chars.map((char, index) => (
        <span
          // Tiles are fixed positions on the board.
          key={`tile-${index}`}
          className={styles["flap"]}
          data-accent={/\d/.test(char) ? true : undefined}
          style={{ "--flap": index } as CSSProperties}
        >
          <span
            key={tiles.flips[index]}
            className={styles["char"]}
            data-step={tiles.flips[index] ? true : undefined}
          >
            {char.trim() ? char : " "}
          </span>
        </span>
      ))}
    </span>
  );
}
