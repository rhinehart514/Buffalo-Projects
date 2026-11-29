"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import styles from "./BetaScreen.module.css";

import { cn } from "@/lib/utils";

import "@/tokens/profileInstrument.css";

/**
 * The city at night: City Hall, the towers, the grain elevators and the lake.
 * Every ":" is a window; a few are lit by someone still at work.
 */
const SKYLINE = String.raw`
                          .
                         /|\
                        |:::|
                       _|:::|_
                      |:::::::|            _
         ___          |:::::::|           |:|
        |:::|    _____|:::::::|_____      |:|   _________
   _    |:::|   |:::::|:::::::|:::::|     |:|   |||||||||
  |:|___|:::|___|:::::|:::::::|:::::|_____|:|___|||||||||__
`
  .replace(/^\n/u, "")
  .replace(/\n$/u, "")
  .split("\n");

const WIDTH = 61;
const SHORE = "~".repeat(WIDTH);
const SWELL = "   ~~       ~~~       ~~        ~~~       ~~        ~~~      ";

/** Where every window is, as "row:column". */
const WINDOWS: readonly string[] = SKYLINE.flatMap((line, row) =>
  [...line].flatMap((char, column) =>
    char === ":" ? [`${row}:${column}`] : [],
  ),
);

const STILL_LIT: ReadonlySet<string> = new Set(
  [3, 17, 40].flatMap((index) => WINDOWS[index] ?? []),
);

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    const change = () => setReduced(query.matches);
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, []);
  return reduced;
}

/** Windows that come on and go off, one at a time, and a lake that moves. */
function useNight(still: boolean): { lit: ReadonlySet<string>; tide: number } {
  const [lit, setLit] = useState<ReadonlySet<string>>(STILL_LIT);
  const [tide, setTide] = useState(0);

  useEffect(() => {
    if (still) {
      setLit(STILL_LIT);
      return;
    }
    const windows = setInterval(() => {
      setLit((current) => {
        const next = new Set(current);
        const window = WINDOWS[Math.floor(Math.random() * WINDOWS.length)];
        if (window) {
          if (next.has(window)) {
            next.delete(window);
          } else {
            next.add(window);
          }
        }
        // Keep the city mostly dark: a handful of people working late.
        while (next.size > 7) {
          const first = next.values().next().value;
          if (first === undefined) {
            break;
          }
          next.delete(first);
        }
        return next;
      });
    }, 700);
    const water = setInterval(() => setTide((t) => (t + 1) % WIDTH), 420);
    return () => {
      clearInterval(windows);
      clearInterval(water);
    };
  }, [still]);

  return { lit, tide };
}

function City() {
  const still = useReducedMotion();
  const { lit, tide } = useNight(still);
  const swell = useMemo(
    () => SWELL.slice(WIDTH - tide) + SWELL.slice(0, WIDTH - tide),
    [tide],
  );

  return (
    <pre className={styles["city"]} aria-hidden>
      {SKYLINE.map((line, row) => (
        <span key={row} className={styles["line"]}>
          {[...line.padEnd(WIDTH)].map((char, column) =>
            char === ":" ? (
              <span
                key={column}
                className={styles["window"]}
                data-lit={lit.has(`${row}:${column}`) || undefined}
              >
                :
              </span>
            ) : (
              char
            ),
          )}
        </span>
      ))}
      <span className={cn(styles["line"], styles["shore"])}>{SHORE}</span>
      <span className={cn(styles["line"], styles["lake"])}>{swell}</span>
    </pre>
  );
}

/**
 * What a person sees on a profile or organization screen while those are in
 * private beta and they are neither let in nor in line: the city at night,
 * what is closed, the way onto the waitlist, and what is open to them now.
 */
export function BetaScreen({
  signedIn,
  destination = "/app",
}: {
  signedIn: boolean;
  /** Where signing in returns to. */
  destination?: string;
}) {
  const signInHref = `/signin?redirect=${encodeURIComponent(destination)}`;
  return (
    <div data-instrument="" className={styles["screen"]}>
      <main className={styles["main"]}>
        <City />
        <p className={styles["mark"]}>
          private beta
          <span className={styles["cursor"]} aria-hidden>
            _
          </span>
        </p>
        <h1 className={styles["title"]}>
          Profiles and organizations are still being built.
        </h1>
        <p className={styles["body"]}>
          A small group is using them first while we get them right. Join the
          waitlist and you can start your profile while you wait. Jobs, events
          and the jobs data are open to everyone, right now.
        </p>
        <nav className={styles["moves"]} aria-label="Open now">
          <Link href="/beta" className={styles["primary"]}>
            Join the waitlist
          </Link>
          <Link href="/jobs" className={styles["quiet"]}>
            Browse jobs
          </Link>
          <Link href="/events" className={styles["quiet"]}>
            See events
          </Link>
        </nav>
        <p className={styles["aside"]}>
          {signedIn ? (
            <>
              Your account is safe and waiting.{" "}
              <Link href="/app/settings">Account settings</Link>
            </>
          ) : (
            <>
              In the beta? <Link href={signInHref}>Sign in</Link>
            </>
          )}
        </p>
      </main>
    </div>
  );
}
