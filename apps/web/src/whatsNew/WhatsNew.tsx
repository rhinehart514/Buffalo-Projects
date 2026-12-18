"use client";

import { useEffect, useMemo, useRef } from "react";
import type { ReactNode } from "react";

import { fetchFeedback, postFeedback } from "./client";
import { repliedIn, type FeedbackNote } from "./feedback";
import { newSince, shipLog, shippedStreak, sinceLabel } from "./log";
import { readSeen, useWhatsNewStore, VISITOR, writeSeen } from "./store";
import styles from "./WhatsNew.module.css";
import { WhatsNewDialog } from "./WhatsNewDialog";

import { Button } from "@/components/ui/Button";
import { ChatCircleDots, Sparkle } from "@/icons";
import { useAuthStore } from "@/stores/authStore";
import { todayIso } from "@/time/buffaloDate";

function useLog() {
  const today = todayIso();
  return useMemo(() => {
    const log = shipLog(today);
    return { today, log, streak: shippedStreak(log, today) };
  }, [today]);
}

function useWhatsNewState() {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const { today, log, streak } = useLog();
  const seen = useWhatsNewStore((state) => state.seen);
  const unread = seen === undefined ? [] : newSince(log, seen);
  return { uid, today, log, streak, seen, unread };
}

/**
 * Reads this person's last-seen day and notes once they are signed in. Notes
 * are one account's: they clear when the account changes, and an answer that
 * arrives for an account no longer signed in is dropped.
 */
function useLoadOnce(uid: string | null, visitor: boolean) {
  const setSeen = useWhatsNewStore((state) => state.setSeen);
  const setNotes = useWhatsNewStore((state) => state.setNotes);
  useEffect(() => {
    setNotes(null);
    if (!uid) {
      // Signed out, the browser itself is remembered and there are no notes.
      if (visitor) {
        setSeen(readSeen(VISITOR, window.localStorage));
      }
      return;
    }
    let current = true;
    setSeen(readSeen(uid, window.localStorage));
    fetchFeedback().then(
      (notes) => current && setNotes(notes),
      () => current && setNotes([]),
    );
    return () => {
      current = false;
    };
  }, [uid, visitor, setSeen, setNotes]);
}

/**
 * The sidebar's foot, signed in: the shipped-daily line, What's new with
 * what you haven't seen, and Feedback with its answer time or its replies.
 * `extra` sits above the What's new row.
 */
export function SidebarShipped({
  extra,
  hideNew = false,
}: {
  extra?: ReactNode;
  /** The holiday card has taken What's new's row (canvas: Releases as presents, step 5). */
  hideNew?: boolean;
}) {
  const { streak, unread } = useWhatsNewState();
  const show = useWhatsNewStore((state) => state.show);
  const notes = useWhatsNewStore((state) => state.notes);
  const replies = notes?.filter((note) => note.reply).length ?? 0;
  const latest = notes?.[0];
  return (
    <section aria-label="Shipped daily" className={styles["rail"]}>
      <p className={styles["railHead"]}>SHIPPED DAILY · DAY {streak.days}</p>
      {extra}
      {hideNew ? null : (
        <Button
          variant="surface"
          type="button"
          className={styles["railRow"]}
          data-unread={unread.length > 0 || undefined}
          onClick={() => show("new")}
        >
          <Sparkle aria-hidden data-tone="action" />
          <span className={styles["railLabel"]}>What&apos;s new</span>
          {unread.length ? (
            <>
              <span className={styles["dot"]} aria-hidden />
              <span className={styles["railCount"]}>
                {unread.length}
                <span className="sr-only"> new</span>
              </span>
            </>
          ) : null}
        </Button>
      )}
      <Button
        variant="surface"
        type="button"
        className={styles["railRow"]}
        onClick={() => show("feedback")}
      >
        <ChatCircleDots aria-hidden />
        <span className={styles["railLabel"]}>Feedback</span>
        {replies ? (
          <span className={styles["badge"]}>
            {replies} {replies === 1 ? "reply" : "replies"}
          </span>
        ) : (
          <span className={styles["railMeta"]}>24–48h</span>
        )}
      </Button>
      {latest ? <NoteCard note={latest} /> : null}
    </section>
  );
}

/** A sent note and, once it comes, the person's reply. */
export function NoteCard({ note }: { note: FeedbackNote }) {
  return (
    <div className={styles["note"]}>
      <p className={styles["yours"]}>{note.text}</p>
      {note.reply ? (
        <div className={styles["answer"]}>
          <p>{note.reply.text}</p>
          <p className={styles["answerBy"]}>
            {note.reply.by} · {repliedIn(note)}
          </p>
        </div>
      ) : (
        <p className={styles["pending"]}>A person replies within 24–48 hours</p>
      )}
    </div>
  );
}

/**
 * The pop-up, wired to the shell: opens once per new ship (the last day
 * seen is kept per person in this browser) and from the sidebar rows.
 */
export function WhatsNewHost({
  newPanel,
  title,
  visitor = false,
  greet = true,
}: {
  newPanel?: ReactNode;
  title?: string;
  /**
   * Nobody is signed in: the pop-up opens once for this browser, never per
   * ship day, and has no Feedback tab (a note needs an account).
   */
  visitor?: boolean;
  /** Whether it may open by itself here; the rows open it either way. */
  greet?: boolean;
}) {
  const { uid, today, log, seen, unread } = useWhatsNewState();
  useLoadOnce(uid, visitor);
  const { open, tab, setOpen, setTab, show, setSeen, setNotes } =
    useWhatsNewStore();
  const latest = log[0]?.date ?? null;

  // The account and ship day already greeted: a late-loading log or seen
  // date must not pull an open pop-up back from Feedback to What's new.
  const greeted = useRef<string | null>(null);
  useEffect(() => {
    if (!greet || seen === undefined || !latest) {
      return;
    }
    const arrival = `${uid ?? ""}:${latest}`;
    if (greeted.current === arrival) {
      return;
    }
    // A driven browser (tests, screenshots) is never met by the pop-up
    // signed out, so the public pages they read stay in reach.
    if (
      visitor
        ? seen === null && !navigator.webdriver
        : seen === null || seen < latest
    ) {
      greeted.current = arrival;
      show("new");
    }
    // Once per arrival of a new ship day, not on every render.
  }, [greet, visitor, seen, latest, show, uid]);

  const shown = unread.length ? unread : log.filter((e) => e.date === latest);
  const sinceDay = seen ?? log[log.length - 1]?.date ?? today;
  return (
    <WhatsNewDialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        const who = uid ?? (visitor ? VISITOR : null);
        if (!next && who && latest) {
          writeSeen(who, latest, window.localStorage);
          setSeen(latest);
        }
      }}
      tab={tab}
      onTabChange={setTab}
      entries={shown}
      since={sinceLabel(sinceDay, today)}
      newPanel={newPanel}
      title={title}
      feedback={!visitor}
      onSend={async (kind, text) => {
        const note = await postFeedback({ kind, text });
        setNotes([note, ...(useWhatsNewStore.getState().notes ?? [])]);
        return note;
      }}
    />
  );
}
