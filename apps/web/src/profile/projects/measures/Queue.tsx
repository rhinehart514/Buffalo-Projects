"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { z } from "zod";

import styles from "./Queue.module.css";

import { Link } from "@/components/common/Link";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { ChevronLeft, ChevronRight } from "@/icons";
import {
  ageWords,
  holderWords,
  QUEUE_SHOWN,
  type QueueItem,
} from "@/projectRecord/queue";
import { DAY_MS } from "@/time/duration";

/*
 * The action queue: one list across every project, each item a fact
 * with whose court it is in, how long it has sat and its one move. Items
 * clear themselves when the evidence changes; nothing is checked off. A
 * snooze lasts a week or until the evidence behind the item changes,
 * whichever comes first, and lives in this browser only.
 */

const SNOOZE_DAYS = 7;

// What this browser keeps; anything that doesn't read as this is forgotten.
const KeptSchema = z.object({
  snoozed: z.record(
    z.string(),
    z.object({ version: z.string(), until: z.string() }),
  ),
  /** Item keys open when the person last looked. */
  seen: z.array(z.string()),
});
type Kept = z.infer<typeof KeptSchema>;

const EMPTY: Kept = { snoozed: {}, seen: [] };

function storageKey(uid: string): string {
  return `buffalo:queue:${uid}`;
}

function readKept(uid: string): Kept {
  try {
    const raw = window.localStorage.getItem(storageKey(uid));
    const parsed = raw ? KeptSchema.safeParse(JSON.parse(raw)) : null;
    return parsed?.success ? parsed.data : EMPTY;
  } catch {
    return EMPTY;
  }
}

/** How many showed when this browser last looked; null when it never has. */
function lastOpen(uid: string): number | null {
  const kept = readKept(uid);
  return kept === EMPTY
    ? null
    : kept.seen.filter((key) => !kept.snoozed[key]).length;
}

function writeKept(uid: string, kept: Kept): void {
  try {
    window.localStorage.setItem(storageKey(uid), JSON.stringify(kept));
  } catch {
    // A full or blocked store only forgets snoozes; the queue still reads.
  }
}

/** Snoozed: the same evidence, and the week not over. */
function isSnoozed(item: QueueItem, kept: Kept, now: number): boolean {
  const snooze = kept.snoozed[item.key];
  return Boolean(
    snooze && snooze.version === item.version && Date.parse(snooze.until) > now,
  );
}

/**
 * The queue's state in this browser: which items are snoozed, and how many
 * cleared since the person last looked. Looking is recorded once the queue
 * has read, so the next visit counts from now.
 */
export function useQueue(
  uid: string | null,
  items: readonly QueueItem[] | null,
) {
  const [kept, setKept] = useState<Kept>(EMPTY);
  const [cleared, setCleared] = useState(0);
  // Counted once a visit: what cleared between the last visit and this one.
  const counted = useRef(false);
  // Items are rebuilt on every read: follow what they say, not their identity.
  const signature = items
    ? items.map((item) => `${item.key}@${item.version}`).join("|")
    : null;
  useEffect(() => {
    if (!uid || items === null) {
      return;
    }
    const before = readKept(uid);
    const open = new Set(items.map((item) => item.key));
    if (!counted.current) {
      counted.current = true;
      setCleared(before.seen.filter((key) => !open.has(key)).length);
    }
    const now = Date.now();
    // Forget snoozes whose item is gone or whose week is over.
    const snoozed = Object.fromEntries(
      Object.entries(before.snoozed).filter(
        ([key, snooze]) => open.has(key) && Date.parse(snooze.until) > now,
      ),
    );
    const next = { snoozed, seen: [...open] };
    writeKept(uid, next);
    setKept(next);
    // signature stands for items.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, signature]);
  const snooze = useCallback(
    (item: QueueItem) => {
      if (!uid) {
        return;
      }
      const until = new Date(Date.now() + SNOOZE_DAYS * DAY_MS).toISOString();
      setKept((current) => {
        const next = {
          ...current,
          snoozed: {
            ...current.snoozed,
            [item.key]: { version: item.version, until },
          },
        };
        writeKept(uid, next);
        return next;
      });
    },
    [uid],
  );
  const now = Date.now();
  const open = useMemo(
    () => (items ?? []).filter((item) => !isSnoozed(item, kept, now)),
    // `now` moves every render; snoozes only change with kept.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [signature, kept],
  );
  const snoozedCount = (items?.length ?? 0) - open.length;
  return { open, snoozedCount, cleared, snooze };
}

/** Someone else holds it and a source's evidence closes it: it leaves by itself. */
function selfClosing(item: QueueItem): boolean {
  return Boolean(item.closesOn) && item.holder.kind !== "you";
}

/**
 * Under the fact: what a handoff waits for. A project's own needs say
 * nothing here; the fact and its button already do.
 */
function contextWords(item: QueueItem): string | null {
  return item.act.kind === "handoff" && item.closesOn
    ? `Waiting for ${item.closesOn}`
    : null;
}

/** How long it has sat, unless the fact already says ("Nothing new in 19 days"). */
function ageOf(item: QueueItem): string {
  return item.act.kind === "look" ? "" : ageWords(item.ageDays);
}

function MoveButton({
  item,
  onPeek,
  lead = false,
}: {
  item: QueueItem;
  onPeek?: ((projectId: string) => void) | undefined;
  /** The deck's front card: the one blue action, a size up. */
  lead?: boolean;
}) {
  const { label, href, peek, work } = item.move;
  // It closes on evidence in someone else's court: nothing for you to do.
  const variant = lead && !selfClosing(item) ? "primary" : "secondary";
  const size = lead ? "sm" : "xs";
  if (work) {
    return (
      <ButtonLink
        href={work.url}
        target="_blank"
        rel="noreferrer"
        variant={variant}
        size={size}
      >
        {work.label}
      </ButtonLink>
    );
  }
  if (peek && onPeek) {
    return (
      <Button variant={variant} size={size} onClick={() => onPeek(peek)}>
        {label}
      </Button>
    );
  }
  return (
    <ButtonLink
      href={href}
      render={<Link href={href} />}
      variant={variant}
      size={size}
    >
      {label}
    </ButtonLink>
  );
}

/** One item of a project's own: whose court, the fact, how long, the move. */
function QueueRow({ item }: { item: QueueItem }) {
  const age = ageOf(item);
  return (
    <li
      className={styles["row"]}
      data-overdue={item.overdue ? "" : undefined}
      data-calm={item.tier === 3 ? "" : undefined}
    >
      <span
        className={styles["holder"]}
        data-you={item.holder.kind === "you" ? "" : undefined}
      >
        {holderWords(item.holder)}
      </span>
      <span className={styles["what"]}>
        <span className={styles["fact"]}>{item.fact}</span>
        {contextWords(item) ? (
          <span className={styles["context"]}>{contextWords(item)}</span>
        ) : null}
      </span>
      <span className={styles["age"]}>
        {age ? (
          <>
            {item.overdue ? "waiting " : ""}
            {age}
          </>
        ) : null}
      </span>
      <span className={styles["moves"]}>
        <MoveButton item={item} />
      </span>
    </li>
  );
}

/** A project's own items, as Peek lists them: no project name, no snooze. */
export function QueueList({ items }: { items: readonly QueueItem[] }) {
  return (
    <ol className={styles["list"]}>
      {items.map((item) => (
        <QueueRow key={item.key} item={item} />
      ))}
    </ol>
  );
}

/** Whose move, said on the card: "Your move", "Sam's move", "Waiting on Sam". */
function turnWords(item: QueueItem): string {
  if (item.holder.kind === "you") {
    return "Your move";
  }
  const who = holderWords(item.holder);
  return item.tier === 3 || item.overdue
    ? `Waiting on ${who}`
    : `${who}’s move`;
}

/** How many cards show behind the front one. */
const DECK_DEPTH = 3;
/** The front card leaves this long before the next one comes forward. */
const LEAVE_MS = 200;

/**
 * Needs you while it reads: the room it took when this person last looked,
 * so the projects under it don't jump. Calm last time holds one line.
 */
function QueueWaiting({ uid }: { uid: string | null }) {
  const last = useMemo(() => (uid ? lastOpen(uid) : null), [uid]);
  return (
    <section
      className={styles["queue"]}
      aria-label="Needs you"
      aria-busy="true"
      data-calm={last === 0 ? "" : undefined}
    >
      {last === 0 ? (
        <div className={styles["calm"]}>
          <Skeleton variant="text" className="w-40" />
        </div>
      ) : (
        <div className={styles["layout"]}>
          <div className={styles["summary"]}>
            <p className={styles["eyebrow"]}>Needs you</p>
            <Skeleton variant="title" className="mt-3 w-40" />
            <ol className={styles["index"]}>
              {Array.from(
                { length: Math.min(last ?? 3, QUEUE_SHOWN) },
                (_, i) => (
                  <li key={i} className={styles["lineWaiting"]}>
                    <Skeleton variant="text" />
                  </li>
                ),
              )}
            </ol>
          </div>
          <div className={styles["deck"]}>
            <div className={styles["card"]} data-front="" />
          </div>
        </div>
      )}
    </section>
  );
}

/**
 * Needs you: on the left, a deck; beside it, how much is yours and every item
 * as a quiet line. The item in hand is the front card, blue as the first move
 * is everywhere, with its one move; the next ones sit behind it,
 * offset and smaller, so the pile shows how much is left. Picking a line
 * brings its card forward; Snooze sends the front card off the deck.
 */
export function Queue({
  uid,
  items,
  onPeek,
  onBackBurner,
}: {
  uid: string | null;
  /** Null while it reads. */
  items: readonly QueueItem[] | null;
  onPeek?: ((projectId: string) => void) | undefined;
  /** Put a project down, from its card; left out for one that isn't theirs. */
  onBackBurner?: ((projectId: string) => (() => void) | undefined) | undefined;
}) {
  const { open, snoozedCount, cleared, snooze } = useQueue(uid, items);
  const [all, setAll] = useState(false);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<string | null>(null);
  const leaveTimer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (leaveTimer.current !== null) {
        window.clearTimeout(leaveTimer.current);
      }
    },
    [],
  );
  if (items === null) {
    return <QueueWaiting uid={uid} />;
  }
  const notes = [
    cleared ? `${cleared} cleared on their own since you last looked` : null,
    snoozedCount ? `${snoozedCount} snoozed` : null,
  ].filter(Boolean);
  if (!open.length) {
    return (
      <section className={styles["queue"]} aria-label="Needs you" data-calm="">
        <p className={styles["calm"]}>
          <span className={styles["title"]}>Nothing needs you.</span>
          {notes.length ? ` ${notes.join(" · ")}.` : null}
        </p>
      </section>
    );
  }
  const activeIndex = Math.max(
    0,
    open.findIndex((item) => item.key === activeKey),
  );
  const active = open[activeIndex] ?? open[0];
  // The deck, front first: the item in hand, then the ones after it.
  const deck = [
    ...open.slice(activeIndex),
    ...open.slice(0, activeIndex),
  ].slice(0, DECK_DEPTH + 1);
  const shown = all ? open : open.slice(0, QUEUE_SHOWN);
  const more = open.length - shown.length;
  const yours = open.filter((item) => item.holder.kind === "you").length;
  const waitingOn = open.length - yours;
  const step = (by: number) => {
    const next = open[(activeIndex + by + open.length) % open.length];
    setActiveKey(next ? next.key : null);
  };
  const sendOff = (item: QueueItem) => {
    setLeaving(item.key);
    const after = open[(activeIndex + 1) % open.length];
    leaveTimer.current = window.setTimeout(() => {
      setLeaving(null);
      setActiveKey(after && after.key !== item.key ? after.key : null);
      snooze(item);
    }, LEAVE_MS);
  };
  return (
    <section className={styles["queue"]} aria-label="Needs you">
      <div className={styles["layout"]}>
        <div className={styles["summary"]}>
          <p className={styles["eyebrow"]}>Needs you</p>
          <p className={styles["headline"]}>
            {yours ? (
              <>
                <span className={styles["figure"]}>{yours}</span>{" "}
                {yours === 1 ? "is your move" : "are your move"}
              </>
            ) : (
              "Nothing is your move"
            )}
            {waitingOn ? (
              <span className={styles["aside"]}>
                {" "}
                · {waitingOn} waiting on others
              </span>
            ) : null}
          </p>
          {notes.length ? (
            <p className={styles["notes"]}>{notes.join(" · ")}</p>
          ) : null}
          {/* One item is already the card. */}
          {open.length > 1 ? (
            <ol className={styles["index"]}>
              {shown.map((item) => {
                const age = ageOf(item);
                return (
                  <li key={item.key}>
                    <Button
                      variant="surface"
                      className={styles["line"]}
                      aria-current={
                        item.key === active?.key ? "true" : undefined
                      }
                      data-overdue={item.overdue ? "" : undefined}
                      data-calm={
                        item.tier === 3 || selfClosing(item) ? "" : undefined
                      }
                      onClick={() => setActiveKey(item.key)}
                    >
                      <span className={styles["lineWho"]}>
                        {holderWords(item.holder)}
                      </span>
                      <span className={styles["lineWhat"]}>
                        <span className={styles["lineProject"]}>
                          {item.projectName}
                        </span>{" "}
                        {item.fact}
                      </span>
                      <span className={styles["lineAge"]}>{age}</span>
                    </Button>
                  </li>
                );
              })}
            </ol>
          ) : null}
          {more > 0 || all ? (
            <Button variant="link" size="xs" onClick={() => setAll(!all)}>
              {all ? "Fewer" : `${more} more`}
            </Button>
          ) : null}
        </div>
        <div
          className={styles["deck"]}
          style={
            {
              "--deck-depth": Math.min(deck.length - 1, DECK_DEPTH),
            } as CSSProperties
          }
        >
          {deck
            .map((item, depth) => {
              const age = ageOf(item);
              const front = depth === 0;
              const putDown =
                item.act.kind === "look"
                  ? onBackBurner?.(item.projectId)
                  : undefined;
              return (
                <article
                  key={item.key}
                  className={styles["card"]}
                  style={{ "--depth": depth } as CSSProperties}
                  data-front={front ? "" : undefined}
                  data-leaving={leaving === item.key ? "" : undefined}
                  data-overdue={item.overdue ? "" : undefined}
                  aria-hidden={front ? undefined : true}
                  inert={!front}
                  aria-label={
                    front
                      ? `${turnWords(item)}: ${item.projectName}, ${item.fact}`
                      : undefined
                  }
                >
                  <div className={styles["cardHead"]}>
                    <span
                      className={styles["turn"]}
                      data-you={item.holder.kind === "you" ? "" : undefined}
                    >
                      {turnWords(item)}
                    </span>
                    {age ? (
                      <span className={styles["cardAge"]}>
                        {item.overdue ? `waiting ${age}` : age}
                      </span>
                    ) : null}
                    {open.length > 1 ? (
                      <span className={styles["pager"]}>
                        <span className={styles["pagerCount"]}>
                          {activeIndex + 1} of {open.length}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Previous"
                          onClick={() => step(-1)}
                        >
                          <ChevronLeft aria-hidden />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Next"
                          onClick={() => step(1)}
                        >
                          <ChevronRight aria-hidden />
                        </Button>
                      </span>
                    ) : null}
                  </div>
                  <p className={styles["cardProject"]}>{item.projectName}</p>
                  <p className={styles["cardFact"]}>{item.fact}</p>
                  {contextWords(item) ? (
                    <p className={styles["cardContext"]}>
                      {contextWords(item)}
                    </p>
                  ) : null}
                  <div className={styles["cardFoot"]}>
                    <MoveButton item={item} onPeek={onPeek} lead />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => sendOff(item)}
                      aria-label={`Snooze for a week, or until it changes: ${item.projectName}, ${item.fact}`}
                    >
                      Snooze
                    </Button>
                    {putDown ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={putDown}
                        aria-label={`Move ${item.projectName} to the back burner`}
                      >
                        Back burner
                      </Button>
                    ) : null}
                  </div>
                </article>
              );
            })
            // Back cards first in the DOM, so the front one paints on top.
            .reverse()}
        </div>
      </div>
    </section>
  );
}
