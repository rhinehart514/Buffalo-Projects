"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";

import styles from "./BetaScreen.module.css";

import { cn } from "@/lib/utils";
import { TEAM_INVITE_DAYS } from "@/teams/contracts";
import { BetaDoor, liveJoinApi, useJoinAccount } from "@/waitlist/ui/JoinPage";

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

/** Whose team and who asked, when the beta stopped someone on an invite link. */
type InviteFrom = { readonly team: string; readonly invitedBy: string };

const INVITE_PATH = /^\/app\/team\/join\/([\w-]+)\/?$/u;
const inviteSchema = z.object({ team: z.string(), invitedBy: z.string() });

/**
 * Read the invite behind a join link, so a person the beta stops still learns
 * who asked them onto which team. A spent or failed read says nothing more.
 */
function useInvite(pathname: string): InviteFrom | null {
  const token = INVITE_PATH.exec(pathname)?.[1] ?? null;
  const [invite, setInvite] = useState<InviteFrom | null>(null);
  useEffect(() => {
    if (!token) {
      setInvite(null);
      return undefined;
    }
    let live = true;
    void (async () => {
      try {
        const response = await fetch(
          `/api/teams/join/${encodeURIComponent(token)}`,
          { cache: "no-store" },
        );
        const from = response.ok
          ? inviteSchema.parse(await response.json())
          : null;
        if (live) {
          setInvite(from);
        }
      } catch (error) {
        console.error("[beta] invite read failed", error);
      }
    })();
    return () => {
      live = false;
    };
  }, [token]);
  return invite;
}

/**
 * The one screen the private beta shows wherever it stops someone: on /app
 * signed out, signed in and not let in, waiting in line, opening a team
 * invite, or claiming an Organization's page. The city at night, what is
 * closed and why, the beta door (email, room code, place in line), and what
 * is open to everyone now.
 */
export function BetaScreen({
  signedIn,
  destination,
}: {
  signedIn: boolean;
  /** Where getting in or signing in returns to. Defaults to this page. */
  destination?: string;
}) {
  const pathname = usePathname() ?? "/app";
  const here = destination ?? pathname;
  const account = useJoinAccount();
  const invite = useInvite(pathname);
  const signInHref = `/signin?redirect=${encodeURIComponent(here)}`;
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
          {invite
            ? `${invite.invitedBy} asked you onto ${invite.team}`
            : "Profiles, Teams and Organization pages are in a private beta."}
        </h1>
        <p className={styles["body"]}>
          {invite
            ? `Teams open once you’re in the beta. Get in now with a code from one of our events, or join the waitlist. The invite lasts ${TEAM_INVITE_DAYS} days from when it was sent.`
            : "Get in now with a code from one of our events. Otherwise join the waitlist: we let people in by hand, a few at a time, and earlier sign-ups go first. Jobs and events are open to everyone right now."}
        </p>
        <div className={styles["door"]}>
          <BetaDoor
            account={account}
            source="direct"
            code=""
            api={liveJoinApi}
            destination={here}
          />
        </div>
        <nav className={styles["moves"]} aria-label="Open now">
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
              Your account is safe.{" "}
              <Link href="/app/settings">Account settings</Link>
            </>
          ) : (
            <>
              Already in? <Link href={signInHref}>Sign in</Link>
            </>
          )}
        </p>
      </main>
    </div>
  );
}
