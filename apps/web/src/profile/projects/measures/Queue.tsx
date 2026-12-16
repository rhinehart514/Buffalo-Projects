"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";

import styles from "./Queue.module.css";

import { Link } from "@/components/common/Link";
import { Button, ButtonLink } from "@/components/ui/Button";
import {
  ageWords,
  holderWords,
  QUEUE_SHOWN,
  type QueueItem,
} from "@/projectRecord/queue";

/*
 * The action queue (12/16): one list across every project, each item a fact
 * with whose court it is in, how long it has sat and its one move. Items
 * clear themselves when the evidence changes; nothing is checked off. A
 * snooze lasts a week or until the evidence behind the item changes,
 * whichever comes first, and lives in this browser only.
 */

const SNOOZE_DAYS = 7;
const DAY_MS = 86_400_000;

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

function MoveButton({
  item,
  onPeek,
}: {
  item: QueueItem;
  onPeek?: ((projectId: string) => void) | undefined;
}) {
  const { label, href, peek } = item.move;
  if (peek && onPeek) {
    return (
      <Button variant="secondary" size="xs" onClick={() => onPeek(peek)}>
        {label}
      </Button>
    );
  }
  return (
    <ButtonLink
      href={href}
      render={<Link href={href} />}
      variant="secondary"
      size="xs"
    >
      {label}
    </ButtonLink>
  );
}

/** One item: whose court, the project and its fact, how long, the move. */
export function QueueRow({
  item,
  showProject = true,
  onPeek,
  onSnooze,
}: {
  item: QueueItem;
  showProject?: boolean;
  onPeek?: ((projectId: string) => void) | undefined;
  onSnooze?: ((item: QueueItem) => void) | undefined;
}) {
  const age = ageWords(item.ageDays);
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
        {showProject ? (
          <span className={styles["project"]}>{item.projectName}</span>
        ) : null}
        <span className={styles["fact"]}>{item.fact}</span>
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
        <MoveButton item={item} onPeek={onPeek} />
        {onSnooze ? (
          <Button
            variant="ghost"
            size="xs"
            onClick={() => onSnooze(item)}
            aria-label={`Snooze for a week, or until it changes: ${item.projectName}, ${item.fact}`}
          >
            Snooze
          </Button>
        ) : null}
      </span>
    </li>
  );
}

/** A project's own items, as Peek lists them: no project name, no snooze. */
export function QueueList({ items }: { items: readonly QueueItem[] }) {
  return (
    <ol className={styles["list"]}>
      {items.map((item) => (
        <QueueRow key={item.key} item={item} showProject={false} />
      ))}
    </ol>
  );
}

/**
 * What needs a move across every project, before any figure. Their move
 * and anything overdue first; what waits calmly on someone else last.
 */
export function Queue({
  uid,
  items,
  onPeek,
}: {
  uid: string | null;
  /** Null while it reads. */
  items: readonly QueueItem[] | null;
  onPeek?: ((projectId: string) => void) | undefined;
}) {
  const { open, snoozedCount, cleared, snooze } = useQueue(uid, items);
  const [all, setAll] = useState(false);
  if (items === null) {
    return null;
  }
  const notes = [
    cleared
      ? `${cleared} cleared since you last looked, from what changed`
      : null,
    snoozedCount ? `${snoozedCount} snoozed` : null,
  ].filter(Boolean);
  if (!open.length) {
    return (
      <section className={styles["queue"]} aria-label="Needs you" data-calm="">
        <p className={styles["lead"]}>
          <b>Nothing needs you.</b>
          {notes.length ? ` ${notes.join(" · ")}.` : null}
        </p>
      </section>
    );
  }
  const shown = all ? open : open.slice(0, QUEUE_SHOWN);
  const more = open.length - shown.length;
  const yours = open.filter((item) => item.tier < 3).length;
  return (
    <section className={styles["queue"]} aria-label="Needs you">
      <p className={styles["lead"]}>
        <b>Needs you</b>{" "}
        <span className={styles["count"]}>
          {yours ? `${yours} across your projects` : "Nothing is your move"}
          {notes.length ? ` · ${notes.join(" · ")}` : null}
        </span>
      </p>
      <ol className={styles["list"]}>
        {shown.map((item) => (
          <QueueRow
            key={item.key}
            item={item}
            onPeek={onPeek}
            onSnooze={snooze}
          />
        ))}
      </ol>
      {more > 0 || all ? (
        <Button variant="link" size="xs" onClick={() => setAll(!all)}>
          {all ? "Fewer" : `${more} more`}
        </Button>
      ) : null}
    </section>
  );
}
