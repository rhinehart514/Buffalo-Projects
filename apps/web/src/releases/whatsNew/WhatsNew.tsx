"use client";

import { useEffect, useMemo, useRef } from "react";
import type { ReactNode } from "react";

import { newSince, shipLog, shippedStreak, sinceLabel } from "./log";
import {
  readSeen,
  useWhatsNewStore,
  writeSeen,
  type WhatsNewTab,
} from "./store";
import styles from "./WhatsNew.module.css";
import { WhatsNewDialog } from "./WhatsNewDialog";

import { Button } from "@/components/ui/Button";
import { ChatCircleDots, Sparkle } from "@/icons";
import {
  repliedIn,
  REPLY_PROMISE,
  type FeedbackNote,
} from "@/releases/feedback/feedback";
import {
  sendFeedbackNote,
  useFeedbackNotes,
  useLoadFeedbackNotes,
} from "@/releases/feedback/notes";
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

/** Reads this person's last-seen day once they are signed in. */
function useLoadSeen(uid: string | null) {
  const setSeen = useWhatsNewStore((state) => state.setSeen);
  useEffect(() => {
    if (uid) {
      setSeen(readSeen(uid, window.localStorage));
    }
  }, [uid, setSeen]);
}

/**
 * The sidebar's foot, signed in: the shipped-daily line, What's new with
 * what you haven't seen, and Feedback with its answer time or its replies.
 * `extra` sits above the What's new row; `onOpen` runs as either row opens
 * its pop-up, so the phone menu can step out of the way.
 */
export function SidebarShipped({
  extra,
  hideNew = false,
  onOpen,
}: {
  extra?: ReactNode;
  /** The holiday card has taken What's new's row (canvas: Releases as presents, step 5). */
  hideNew?: boolean;
  onOpen?: (() => void) | undefined;
}) {
  const { streak, unread } = useWhatsNewState();
  const showTab = useWhatsNewStore((state) => state.show);
  const show = (tab: WhatsNewTab) => {
    onOpen?.();
    showTab(tab);
  };
  const notes = useFeedbackNotes((state) => state.notes);
  const replies = notes?.filter((note) => note.reply).length ?? 0;
  const latest = notes?.[0];
  return (
    <section aria-label="Shipped daily" className={styles["rail"]}>
      <p className={styles["railHead"]}>
        SHIPPED DAILY{streak.days ? ` · DAY ${streak.days}` : null}
      </p>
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
          <span className={styles["railMeta"]}>{REPLY_PROMISE.short}</span>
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
        <p className={styles["pending"]}>
          A person replies within {REPLY_PROMISE.long}
        </p>
      )}
    </div>
  );
}

/**
 * The pop-up, wired to the shell: opens once per new ship (the last day
 * seen is kept per person in this browser) and from the sidebar rows. An
 * account this browser has not met starts from today's ships without the
 * pop-up, so a new builder lands on their work, not on our news.
 */
export function WhatsNewHost({
  newPanel,
  title,
  greet = true,
}: {
  newPanel?: ReactNode;
  title?: string;
  /** Whether it may open by itself here; the rows open it either way. */
  greet?: boolean;
}) {
  const { uid, today, log, seen, unread } = useWhatsNewState();
  useLoadSeen(uid);
  useLoadFeedbackNotes(uid);
  const { open, tab, setOpen, setTab, show, setSeen } = useWhatsNewStore();
  const latest = log[0]?.date ?? null;

  // The account and ship day already greeted: a late-loading log or seen
  // date must not pull an open pop-up back from Feedback to What's new.
  const greeted = useRef<string | null>(null);
  useEffect(() => {
    if (!greet || !uid || seen === undefined || !latest) {
      return;
    }
    if (seen === null) {
      writeSeen(uid, latest, window.localStorage);
      setSeen(latest);
      return;
    }
    const arrival = `${uid}:${latest}`;
    if (greeted.current === arrival) {
      return;
    }
    if (seen < latest) {
      greeted.current = arrival;
      show("new");
    }
    // Once per arrival of a new ship day, not on every render.
  }, [greet, seen, latest, show, setSeen, uid]);

  const shown = unread.length ? unread : log.filter((e) => e.date === latest);
  const sinceDay = seen ?? log[log.length - 1]?.date ?? today;
  return (
    <WhatsNewDialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next && uid && latest) {
          writeSeen(uid, latest, window.localStorage);
          setSeen(latest);
        }
      }}
      tab={tab}
      onTabChange={setTab}
      entries={shown}
      since={sinceLabel(sinceDay, today)}
      newPanel={newPanel}
      title={title}
      onSend={sendFeedbackNote}
    />
  );
}
