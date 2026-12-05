"use client";

import { type FormEvent, useCallback, useEffect, useState } from "react";

import styles from "./Lineup.module.css";

import { Link } from "@/components/common/Link";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  giveSpotBack,
  type HeldSpot,
  heldSpots,
  LineupError,
  type LineupMove,
  type LineupView,
  moveLineup,
  readLineup,
  rememberSpots,
  takeSpot,
} from "@/events/lineupClient";
import { watchSignedIn } from "@/presence/clientAuth";

const POLL_MS = 4000;
/** The name field the page's "Take a spot" moves to. */
export const LINEUP_NAME_FIELD = "lineup-name";

/** The page's one blue action for a native event: straight to the name field. */
export function TakeASpot({ className }: { className?: string }) {
  return (
    <a
      href={`#${LINEUP_NAME_FIELD}`}
      className={className}
      onClick={(event) => {
        const field = document.getElementById(LINEUP_NAME_FIELD);
        if (field) {
          event.preventDefault();
          field.scrollIntoView({ block: "center" });
          field.focus({ preventScroll: true });
        }
      }}
    >
      Take a spot
    </a>
  );
}

/** Read the lineup now and every few seconds while the page is in view. */
export function useLineup(eventId: string, every: number) {
  const [view, setView] = useState<LineupView | null>(null);
  const [failed, setFailed] = useState(false);
  const refresh = useCallback(async () => {
    try {
      setView(await readLineup(eventId));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [eventId]);
  // Read again when the session settles, so a host sees their controls
  // without waiting for the next poll.
  useEffect(() => watchSignedIn(() => void refresh()), [refresh]);
  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refresh();
      }
    }, every);
    return () => window.clearInterval(timer);
  }, [refresh, every]);
  return { view, setView, failed, refresh };
}

function host(link: string): string {
  try {
    const url = new URL(link);
    return `${url.hostname.replace(/^www\./u, "")}${url.pathname === "/" ? "" : url.pathname}`;
  } catch {
    return link;
  }
}

/**
 * A native event's lineup on its own page. Visitors take a spot with a name
 * and, if they like, a link to what they're bringing; the host reorders,
 * removes and moves "now" right here. Visitors never see the host's controls.
 */
export function Lineup({ eventId }: { eventId: string }) {
  const { view, setView, failed, refresh } = useLineup(eventId, POLL_MS);
  const [held, setHeld] = useState<HeldSpot[]>([]);
  const [name, setName] = useState("");
  const [link, setLink] = useState("");
  const [website, setWebsite] = useState("");
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => setHeld(heldSpots(eventId)), [eventId]);

  async function take(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      setProblem("Type your name to take a spot.");
      return;
    }
    setWorking(true);
    setProblem(null);
    try {
      const spot = await takeSpot(eventId, name, link, website);
      const next = [...held, spot];
      setHeld(next);
      rememberSpots(eventId, next);
      setName("");
      setLink("");
      await refresh();
    } catch (error) {
      setProblem(
        error instanceof LineupError
          ? error.message
          : "That didn’t go through. Try again.",
      );
    } finally {
      setWorking(false);
    }
  }

  async function giveBack(spot: HeldSpot) {
    try {
      await giveSpotBack(eventId, spot);
    } catch (error) {
      setProblem(error instanceof LineupError ? error.message : null);
    }
    const next = held.filter(({ id }) => id !== spot.id);
    setHeld(next);
    rememberSpots(eventId, next);
    await refresh();
  }

  async function move(change: LineupMove) {
    try {
      setView(await moveLineup(eventId, change));
    } catch (error) {
      setProblem(
        error instanceof LineupError
          ? error.message
          : "That didn’t go through. Try again.",
      );
    }
  }

  const entries = view?.entries ?? [];
  const mine = new Map(held.map((spot) => [spot.id, spot]));
  const canHost = view?.canHost ?? false;
  const nowIndex = entries.findIndex((entry) => entry.id === view?.nowId);

  return (
    <section
      className={styles["lineup"]}
      aria-labelledby="lineup-title"
      id="lineup"
    >
      <div className={styles["head"]}>
        <h2 id="lineup-title" className={styles["title"]}>
          The lineup
        </h2>
        <p className={styles["lead"]}>
          {view
            ? `Take a spot and show what you’re working on. About ${view.slotMinutes} minutes each, in this order.`
            : "Take a spot and show what you’re working on."}
        </p>
      </div>

      {canHost ? (
        <div
          className={styles["host"]}
          role="group"
          aria-label="Run the lineup"
        >
          <Button
            size="sm"
            onClick={() => void move({ op: "next" })}
            disabled={entries.length === 0 || view?.done}
          >
            {nowIndex < 0 && !view?.done ? "Start with the first" : "Next"}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void move({ op: "previous" })}
            disabled={nowIndex < 0 && !view?.done}
          >
            Back
          </Button>
          <Link
            className={styles["stageLink"]}
            href={`/events/${encodeURIComponent(eventId)}/stage`}
            target="_blank"
          >
            Open the stage screen ↗
          </Link>
        </div>
      ) : null}

      {entries.length > 0 ? (
        <ol className={styles["list"]}>
          {entries.map((entry, index) => {
            const now = entry.id === view?.nowId;
            const spot = mine.get(entry.id);
            return (
              <li
                key={entry.id}
                className={styles["row"]}
                data-now={now ? "" : undefined}
                data-past={nowIndex > index || view?.done ? "" : undefined}
                aria-current={now ? "step" : undefined}
              >
                <span className={styles["when"]}>
                  {now ? "Now" : `about ${entry.about}`}
                </span>
                <span className={styles["who"]}>
                  <span className={styles["name"]}>{entry.name}</span>
                  {entry.link ? (
                    <a
                      className={styles["link"]}
                      href={entry.link}
                      rel="noopener noreferrer nofollow ugc"
                      target="_blank"
                    >
                      {host(entry.link)}
                    </a>
                  ) : null}
                </span>
                <span className={styles["moves"]}>
                  {spot && view?.open ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className={styles["quiet"]}
                      onClick={() => void giveBack(spot)}
                    >
                      Give my spot back
                    </Button>
                  ) : null}
                  {canHost ? (
                    <>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className={styles["quiet"]}
                        aria-label={`Move ${entry.name} up`}
                        disabled={index === 0}
                        onClick={() =>
                          void move({ op: "move", id: entry.id, to: index - 1 })
                        }
                      >
                        ↑
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className={styles["quiet"]}
                        aria-label={`Move ${entry.name} down`}
                        disabled={index === entries.length - 1}
                        onClick={() =>
                          void move({ op: "move", id: entry.id, to: index + 1 })
                        }
                      >
                        ↓
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className={styles["quiet"]}
                        aria-label={`Remove ${entry.name}`}
                        onClick={() =>
                          void move({ op: "remove", id: entry.id })
                        }
                      >
                        Remove
                      </Button>
                    </>
                  ) : null}
                </span>
              </li>
            );
          })}
        </ol>
      ) : view ? (
        <p className={styles["empty"]}>Nobody yet. The first spot is yours.</p>
      ) : failed ? (
        <p className={styles["empty"]}>
          The lineup didn’t load.{" "}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={styles["quiet"]}
            onClick={() => void refresh()}
          >
            Try again
          </Button>
        </p>
      ) : (
        <p className={styles["empty"]} aria-busy="true">
          Reading the lineup…
        </p>
      )}

      {view?.done ? <p className={styles["empty"]}>That’s everyone.</p> : null}

      {view && view.open && !view.full ? (
        <form
          className={styles["take"]}
          onSubmit={(event) => void take(event)}
          noValidate
        >
          <Input
            id={LINEUP_NAME_FIELD}
            aria-label="Your name"
            placeholder="Your name"
            autoComplete="name"
            maxLength={60}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <Input
            aria-label="A link to what you’re bringing, if you like"
            placeholder="Link to what you’re bringing (optional)"
            inputMode="url"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={300}
            value={link}
            onChange={(event) => setLink(event.target.value)}
          />
          <Input
            className={styles["trap"]}
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            name="website"
            value={website}
            onChange={(event) => setWebsite(event.target.value)}
          />
          <Button type="submit" disabled={working}>
            {working ? "Taking a spot…" : "Take a spot"}
          </Button>
        </form>
      ) : view && view.full ? (
        <p className={styles["empty"]}>The lineup is full.</p>
      ) : null}
      {problem ? (
        <p className={styles["problem"]} role="alert">
          {problem}
        </p>
      ) : null}
      <p className={styles["fine"]}>
        Your name and link show here for everyone. Nothing else is kept.
      </p>
    </section>
  );
}
