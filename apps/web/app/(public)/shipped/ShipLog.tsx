"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { z } from "zod";

import o13 from "../cohorts/october-13/October13.module.css";

import styles from "./Shipped.module.css";
import { ShipRow, feedbackSchema } from "./ShipRow";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { flapDate, longDate } from "@/incubator/night";
import { getIdToken } from "@/lib/getIdToken";
import {
  ASK_MAX,
  LINK_MAX,
  NAME_MAX,
  WHAT_MAX,
  groupByWeek,
  type Feedback,
  type Ship,
} from "@/shipped/shipLog";
import { useAuthStore } from "@/stores/authStore";

// Often enough that a projected page feels live; the edge cache absorbs it.
const REFRESH_MS = 8000;

const shipSchema = z.object({
  id: z.string(),
  what: z.string(),
  ask: z.string().nullable(),
  name: z.string().nullable(),
  link: z.string().nullable(),
  author: z.object({ handle: z.string(), name: z.string() }).nullable(),
  week: z.string(),
  createdAt: z.string(),
  feedback: z.array(feedbackSchema),
});
const listSchema = z.object({ ships: z.array(shipSchema) });
const postSchema = z.object({
  ship: shipSchema.nullable().optional(),
  error: z.string().optional(),
});

/** Keeps the newest copy of each ship, so polling and posting never double up. */
function merge(current: readonly Ship[], incoming: readonly Ship[]): Ship[] {
  const byId = new Map(current.map((ship) => [ship.id, ship]));
  for (const ship of incoming) {
    byId.set(ship.id, ship);
  }
  return [...byId.values()];
}

/** A row of split-flap tiles. Each tile replays its flip when its character changes. */
function Flaps({ text, className }: { text: string; className?: string }) {
  return (
    <span className={`${o13["flaps"]} ${className ?? ""}`} aria-hidden="true">
      {[...text].map((char, index) => (
        <span
          key={`tile-${index}`}
          className={o13["flap"]}
          data-accent={/\d/.test(char) ? true : undefined}
          style={{ "--flap": index } as CSSProperties}
        >
          <span key={char} className={styles["flapChar"]}>
            {char.trim() ? char : " "}
          </span>
        </span>
      ))}
    </span>
  );
}

export function ShipLog({
  initialShips,
  currentWeek,
}: {
  initialShips: readonly Ship[];
  currentWeek: string;
}) {
  const [ships, setShips] = useState<Ship[]>(() => [...initialShips]);
  // Ships that arrived after the page loaded flash in; the first paint doesn't.
  const [fresh, setFresh] = useState<ReadonlySet<string>>(() => new Set());
  const known = useRef(new Set(initialShips.map((ship) => ship.id)));

  const [what, setWhat] = useState("");
  const [ask, setAsk] = useState("");
  const [link, setLink] = useState("");
  const [name, setName] = useState("");
  const [website, setWebsite] = useState("");
  const user = useAuthStore((state) => state.user);
  const initialize = useAuthStore((state) => state.initialize);
  // Opt-in: a ship lands on a profile only when the shipper ticks this.
  const [onProfile, setOnProfile] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const ids = {
    what: useId(),
    ask: useId(),
    link: useId(),
    name: useId(),
    profile: useId(),
  };
  const signedIn = Boolean(user);
  const toProfile = signedIn && onProfile;

  useEffect(() => {
    void initialize();
  }, [initialize]);

  const take = useCallback((incoming: readonly Ship[]) => {
    const arrived = incoming.filter((ship) => !known.current.has(ship.id));
    for (const ship of arrived) {
      known.current.add(ship.id);
    }
    if (arrived.length) {
      setFresh((previous) => {
        const next = new Set(previous);
        for (const ship of arrived) {
          next.add(ship.id);
        }
        return next;
      });
    }
    setShips((current) => merge(current, incoming));
  }, []);

  // A reply shows at once; the next refresh brings everyone else's.
  const addFeedback = useCallback((reply: Feedback) => {
    setShips((current) =>
      current.map((ship) =>
        ship.id === reply.shipId &&
        !ship.feedback.some(({ id }) => id === reply.id)
          ? { ...ship, feedback: [...ship.feedback, reply] }
          : ship,
      ),
    );
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const refresh = async () => {
      if (!document.hidden) {
        try {
          const response = await fetch("/api/shipped");
          const parsed = listSchema.safeParse(await response.json());
          if (parsed.success && !stopped) {
            take(parsed.data.ships);
          }
        } catch {
          // A missed refresh is fine; the next one catches up.
        }
      }
      if (!stopped) {
        timer = setTimeout(() => void refresh(), REFRESH_MS);
      }
    };
    timer = setTimeout(() => void refresh(), REFRESH_MS);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [take]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") {
      return;
    }
    setStatus("sending");
    setError(null);
    try {
      const token = toProfile ? await getIdToken() : null;
      if (toProfile && !token) {
        throw new Error("Your session expired. Sign in again.");
      }
      const headers: Record<string, string> = token
        ? {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          }
        : { "Content-Type": "application/json" };
      const response = await fetch("/api/shipped", {
        method: "POST",
        headers,
        body: JSON.stringify({
          what,
          ask,
          link,
          name: toProfile ? "" : name,
          onProfile: toProfile,
          website,
        }),
      });
      const parsed = postSchema.safeParse(await response.json());
      if (!response.ok || !parsed.success) {
        throw new Error(
          (parsed.success && parsed.data.error) ||
            "That didn't save. Try again.",
        );
      }
      if (parsed.data.ship) {
        take([parsed.data.ship]);
      }
      setWhat("");
      setAsk("");
      setLink("");
      setStatus("sent");
    } catch (cause) {
      setStatus("idle");
      setError(cause instanceof Error ? cause.message : "That didn't save.");
    }
  }

  const weeks = groupByWeek(ships);
  if (!weeks.some(({ week }) => week === currentWeek)) {
    weeks.unshift({ week: currentWeek, ships: [] });
  }
  const total = ships.length;

  return (
    <>
      <section className={styles["log"]} aria-label="Ship log">
        <div className={o13["frame"]}>
          {weeks.map(({ week, ships: list }) => (
            <section
              key={week}
              className={styles["week"]}
              aria-label={longDate(week)}
            >
              <header className={styles["weekHead"]}>
                <Flaps
                  text={`TUE ${flapDate(week)}`}
                  className={styles["weekFlaps"]}
                />
                <p className={o13["label"]}>
                  {week === currentWeek ? "This week · " : ""}
                  {list.length} shipped
                </p>
              </header>
              {list.length === 0 ? (
                <p className={styles["empty"]}>
                  Nothing up yet this week. When someone ships, it shows here.
                </p>
              ) : (
                <ol className={styles["ships"]}>
                  {list.map((ship) => (
                    <ShipRow
                      key={ship.id}
                      ship={ship}
                      fresh={fresh.has(ship.id)}
                      onFeedback={addFeedback}
                    />
                  ))}
                </ol>
              )}
            </section>
          ))}
        </div>
      </section>
      <section className={styles["composer"]} aria-labelledby="post-heading">
        <div className={`${o13["frame"]} ${styles["composerFrame"]}`}>
          <h2 id="post-heading" className="sr-only">
            Post what you shipped
          </h2>
          <form
            className={styles["form"]}
            onSubmit={(event) => void submit(event)}
          >
            <p className={styles["composerTitle"]}>
              Shipped something? Put it up for feedback.
            </p>
            <label className={styles["prompt"]} htmlFor={ids.what}>
              This week I shipped
            </label>
            <Input
              id={ids.what}
              className={styles["what"]}
              value={what}
              onChange={(event) => {
                setWhat(event.target.value);
                if (status === "sent") {
                  setStatus("idle");
                }
              }}
              maxLength={WHAT_MAX}
              minLength={2}
              required
              autoComplete="off"
              placeholder="a page that ranks every class at UB"
            />
            <label className={styles["askLine"]} htmlFor={ids.ask}>
              <span>I want feedback on</span>
              <Input
                id={ids.ask}
                value={ask}
                onChange={(event) => setAsk(event.target.value)}
                maxLength={ASK_MAX}
                autoComplete="off"
                placeholder="the signup flow, the price, the name…"
              />
            </label>
            <div className={styles["details"]}>
              <label className={styles["detail"]} htmlFor={ids.link}>
                <span>Link, if there is one</span>
                <Input
                  id={ids.link}
                  value={link}
                  onChange={(event) => setLink(event.target.value)}
                  maxLength={LINK_MAX}
                  inputMode="url"
                  autoComplete="url"
                  autoCapitalize="none"
                  placeholder="example.com"
                />
              </label>
              {toProfile ? null : (
                <label className={styles["detail"]} htmlFor={ids.name}>
                  <span>Your name, if you want</span>
                  <Input
                    id={ids.name}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={NAME_MAX}
                    autoComplete="name"
                    placeholder="Anonymous"
                  />
                </label>
              )}
              <label className={styles["trap"]} aria-hidden="true">
                Website
                <Input
                  tabIndex={-1}
                  value={website}
                  onChange={(event) => setWebsite(event.target.value)}
                  autoComplete="off"
                />
              </label>
              <Button
                type="submit"
                size="lg"
                className={styles["ship"]}
                disabled={status === "sending"}
              >
                {status === "sending" ? "Shipping…" : "Ship it"}
              </Button>
            </div>
            {signedIn ? (
              <label className={styles["profileToggle"]} htmlFor={ids.profile}>
                <input
                  id={ids.profile}
                  type="checkbox"
                  checked={onProfile}
                  onChange={(event) => setOnProfile(event.target.checked)}
                />
                <span>Show it on my Buffalo Projects profile</span>
              </label>
            ) : (
              <p className={styles["profileHint"]}>
                <Link href="/signin?redirect=/shipped">Sign in</Link> to keep
                your ships on your profile.
              </p>
            )}
            <p className={styles["status"]} role="status" aria-live="polite">
              {error ??
                (status === "sent"
                  ? toProfile
                    ? "It's on the board and on your profile."
                    : "It's on the board. Feedback lands under it."
                  : "")}
            </p>
          </form>
          <div className={styles["count"]}>
            <Flaps text={String(total).padStart(3, "0")} />
            <p className={o13["label"]}>
              {total === 1 ? "thing shipped" : "things shipped"}
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
