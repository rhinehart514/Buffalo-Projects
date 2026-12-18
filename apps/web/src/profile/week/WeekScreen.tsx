"use client";

import type { DeliveredLine } from "@buffalo/schema";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from "react";

import styles from "./Week.module.css";
import { weekApi, weekKey, type WeekApi } from "./weekApi";

import { Link } from "@/components/common/Link";
import { CrosshairProvider, DayStrip } from "@/components/patterns/Chart";
import { Empty } from "@/components/patterns/Empty";
import {
  LeadRow,
  LeadSentence,
  PageBar,
} from "@/components/patterns/Instrument";
import { say } from "@/components/patterns/Say/say";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Freshness, type FreshnessState } from "@/components/ui/Freshness";
import { Skeleton } from "@/components/ui/Skeleton";
import { BookmarkSimple, Check, X } from "@/icons";
import { lookedLabel } from "@/jobs/SinceYouLooked";
import { useNextSteps } from "@/next-steps/useNextSteps";
import { useOwnerRead } from "@/profile/ownerReads";
import { Delivered } from "@/profile/projects/Delivered";
import { Queue } from "@/profile/projects/measures/Queue";
import { useYourQueue } from "@/profile/projects/useYourQueue";
import type { QueueItem } from "@/projectRecord/queue";
import { useAuthStore } from "@/stores/authStore";
import { BUFFALO_TIME_ZONE } from "@/time/buffaloDate";
import type {
  WeekApplication,
  WeekRow,
  WeekSavedChange,
  WeekView,
} from "@/week/contracts";

/*
 * Your week (12/14, the Instrument frame): one sentence of what is new for
 * the person's saved searches since they last looked, over a strip of new
 * matches a day; the apply links they opened waiting on a yes or no; each
 * saved search's new rows, which swipe right to save and left for "not for
 * me" (or the two buttons on the row); what changed on what they saved; and
 * the jobs they applied to, each with what its listing says now.
 */

const DAY_MS = 86_400_000;
/** A first look counts the last seven days as new. */
const FIRST_LOOK_DAYS = 7;
/** How far a row travels before letting go acts on it. */
const SWIPE_ACT_PX = 96;
const LEAD_CHART = 40;

const DAY = new Intl.DateTimeFormat("en-US", {
  timeZone: BUFFALO_TIME_ZONE,
  month: "short",
  day: "numeric",
});

export function WeekScreen({ api = weekApi }: { api?: WeekApi }) {
  const router = useRouter();
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const initialized = useAuthStore((state) => state.initialized);
  const initialize = useAuthStore((state) => state.initialize);

  useEffect(() => {
    if (!initialized) {
      void initialize();
    }
  }, [initialized, initialize]);

  const toSignIn = useCallback(
    () => router.replace(`/signin?redirect=${encodeURIComponent("/week")}`),
    [router],
  );

  const queue = useYourQueue(initialized ? uid : null);

  return (
    <WeekBody
      api={api}
      uid={uid}
      ready={initialized}
      onSignedOut={toSignIn}
      queue={queue.projects ? queue.items : null}
      delivered={queue.delivered}
    />
  );
}

/** The page itself, given who is signed in; it never reads the session. */
export function WeekBody({
  api,
  uid,
  ready,
  onSignedOut,
  queue = null,
  delivered = [],
  now = Date.now(),
}: {
  api: WeekApi;
  uid: string | null;
  ready: boolean;
  onSignedOut: () => void;
  /** The Projects action queue, for people with projects: the weekly review of it. */
  queue?: readonly QueueItem[] | null;
  /** What the person and their agents finished: private, newest first. */
  delivered?: readonly DeliveredLine[];
  now?: number;
}) {
  const read = useOwnerRead(ready ? uid : null, weekKey(api), () => api.read());
  const view = read.value ?? null;
  const [looked, setLooked] = useState<{ since: string | null } | null>(null);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const saves = useNextSteps();
  const [saved, setSaved] = useState<ReadonlySet<string> | null>(null);
  const [answers, setAnswers] = useState<
    Readonly<Record<string, WeekApplication["answer"]>>
  >({});
  const [marks, setMarks] = useState<
    Readonly<Record<string, WeekApplication["mark"]>>
  >({});

  useEffect(() => {
    if (ready && !uid) {
      onSignedOut();
    }
  }, [ready, uid, onSignedOut]);

  // One look a visit: it answers the sitting before, so a reload keeps marks.
  useEffect(() => {
    if (!ready || !uid) {
      return;
    }
    let live = true;
    api
      .look()
      .then((since) => live && setLooked({ since }))
      .catch(() => live && setLooked({ since: null }));
    return () => {
      live = false;
    };
  }, [api, ready, uid]);

  const savedIds = useMemo(
    () => saved ?? new Set(saves.data.items.map((item) => item.id)),
    [saved, saves.data.items],
  );

  const sinceAt = useMemo(() => {
    const since = looked?.since ?? view?.since ?? null;
    return since ? Date.parse(since) : now - FIRST_LOOK_DAYS * DAY_MS;
  }, [looked, view, now]);
  const firstLook = !(looked?.since ?? view?.since);

  const hide = useCallback(
    (row: WeekRow) => {
      setHidden((current) => new Set(current).add(row.key));
      const undo = () => {
        setHidden((current) => {
          const next = new Set(current);
          next.delete(row.key);
          return next;
        });
        void api.change({ action: "unhide", key: row.key }).catch(() => {
          say({
            text: "Couldn’t bring it back. Try again.",
            irreversible: true,
            keep: true,
          });
        });
      };
      void api
        .change({ action: "hide", key: row.key })
        .then(() =>
          say({ text: `${row.title}: not for you. It won’t come back.`, undo }),
        )
        .catch(() => {
          undo();
          say({
            text: "Couldn’t hide that. Try again.",
            irreversible: true,
            keep: true,
          });
        });
    },
    [api],
  );

  const toggleSave = useCallback(
    (row: WeekRow) => {
      const was = savedIds.has(row.itemId);
      const next = new Set(savedIds);
      if (was) {
        next.delete(row.itemId);
      } else {
        next.add(row.itemId);
      }
      setSaved(next);
      const put = () => setSaved(new Set(savedIds));
      const target =
        row.kind === "job" ? `${row.organization}’s openings` : row.title;
      void (was ? api.unsave(row.itemId) : api.save(row.itemId))
        .then(() =>
          say({
            text: was ? `${target} removed from Saved.` : `${target} saved.`,
            undo: () => {
              put();
              void (was ? api.save(row.itemId) : api.unsave(row.itemId));
            },
          }),
        )
        .catch(() => {
          put();
          say({
            text: "That didn’t save. Try again.",
            irreversible: true,
            keep: true,
          });
        });
    },
    [api, savedIds],
  );

  const answer = useCallback(
    (application: WeekApplication, value: WeekApplication["answer"]) => {
      const before = answers[application.jobId] ?? application.answer;
      setAnswers((current) => ({ ...current, [application.jobId]: value }));
      const back = () =>
        setAnswers((current) => ({ ...current, [application.jobId]: before }));
      void api
        .change({ action: "answer", jobId: application.jobId, answer: value })
        .then(() =>
          say({
            text:
              value === "applied"
                ? `${application.title} is on your Applied list.`
                : `${application.title} is off your week.`,
            undo: () => {
              back();
              void api.change({
                action: "answer",
                jobId: application.jobId,
                answer: before,
              });
            },
          }),
        )
        .catch(() => {
          back();
          say({
            text: "That didn’t save. Try again.",
            irreversible: true,
            keep: true,
          });
        });
    },
    [api, answers],
  );

  const mark = useCallback(
    (application: WeekApplication, value: WeekApplication["mark"]) => {
      const before = application.mark;
      const set = (next: WeekApplication["mark"]) =>
        setMarks((current) => ({ ...current, [application.jobId]: next }));
      set(value);
      void api
        .change({ action: "mark", jobId: application.jobId, mark: value })
        .then(() => {
          if (value !== "closed") {
            return;
          }
          say({
            text: `${application.title} is off your Applied list.`,
            undo: () => {
              set(before);
              void api.change({
                action: "mark",
                jobId: application.jobId,
                mark: before,
              });
            },
          });
        })
        .catch(() => {
          set(before);
          say({
            text: "That didn’t save. Try again.",
            irreversible: true,
            keep: true,
          });
        });
    },
    [api],
  );

  const applications = useMemo(
    () =>
      (view?.applications ?? []).map((application) => ({
        ...application,
        answer: answers[application.jobId] ?? application.answer,
        mark:
          application.jobId in marks
            ? (marks[application.jobId] ?? null)
            : application.mark,
      })),
    [view, answers, marks],
  );
  const waiting = applications.filter((a) => a.answer === "opened");
  const applied = applications.filter(
    (a) => a.answer === "applied" && a.mark !== "closed",
  );
  const searches = (view?.searches ?? []).map((search) => ({
    ...search,
    rows: search.rows.filter((row) => !hidden.has(row.key)),
  }));

  // Nothing saved yet: the page is the one way to start, with nothing to date.
  const empty =
    view !== null &&
    view.searches.length === 0 &&
    view.savedChanges.length === 0 &&
    applications.length === 0;
  return (
    <div className={styles["page"]}>
      <PageBar
        title="Your week"
        purpose={view && !empty ? "New for your saved searches" : ""}
        stamp={
          view && !empty
            ? { from: "job and event listings", checkedAt: view.checkedAt }
            : null
        }
      />
      <div className={styles["body"]}>
        {read.error && !view ? (
          <Empty
            variant="error"
            title="Your week didn’t load"
            description={read.error}
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() => void read.again()}
              >
                Try again
              </Button>
            }
          />
        ) : null}
        {uid && queue ? <Queue uid={uid} items={queue} /> : null}
        <CrosshairProvider>
          {view === null ? (
            read.error ? null : (
              <LeadRow label="Your week" busy>
                <Skeleton variant="block" />
              </LeadRow>
            )
          ) : (
            <Lead
              view={view}
              searches={searches}
              applications={applications}
              sinceAt={sinceAt}
              firstLook={firstLook}
              now={now}
            />
          )}
        </CrosshairProvider>
        {view && waiting.length ? (
          <section className={styles["section"]} aria-labelledby="week-waiting">
            <h2 id="week-waiting" className={styles["heading"]}>
              Did you apply?
            </h2>
            <ul className={styles["rows"]}>
              {waiting.map((application) => (
                <li key={application.jobId} className={styles["ask"]}>
                  <div className={styles["text"]}>
                    <Link href={application.href} className={styles["title"]}>
                      {application.title}
                    </Link>
                    <span className={styles["meta"]}>
                      {application.employer} · you opened its apply link{" "}
                      {dayWord(application.openedAt, now)}
                    </span>
                  </div>
                  <div className={styles["choices"]}>
                    <Button
                      size="sm"
                      onClick={() => answer(application, "applied")}
                    >
                      I applied
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => answer(application, "not-applied")}
                    >
                      Didn’t apply
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {view && view.savedChanges.length ? (
          <section className={styles["section"]} aria-labelledby="week-changed">
            <h2 id="week-changed" className={styles["heading"]}>
              Changed on what you saved
            </h2>
            <ul className={styles["rows"]}>
              {view.savedChanges.map((change) => (
                <ChangedRow key={change.id} change={change} />
              ))}
            </ul>
          </section>
        ) : null}
        {applied.length ? (
          <section className={styles["section"]} aria-labelledby="week-applied">
            <h2 id="week-applied" className={styles["heading"]}>
              Applied
              <span className={styles["count"]}>
                What the listing says today
              </span>
            </h2>
            <ul className={styles["rows"]}>
              {applied.map((application) => (
                <AppliedRow
                  key={application.jobId}
                  application={application}
                  now={now}
                  onMark={mark}
                />
              ))}
            </ul>
          </section>
        ) : null}
        <Delivered lines={delivered} />
        {view && view.searches.length === 0 ? (
          <Empty
            title="Nothing saved yet"
            description="Search jobs or events, then press Save this search. New matches show up here."
            action={
              <div className={styles["choices"]}>
                <ButtonLink href="/jobs" size="sm">
                  Search jobs
                </ButtonLink>
                <ButtonLink href="/events" size="sm" variant="outline">
                  Browse events
                </ButtonLink>
              </div>
            }
          />
        ) : null}
        {searches.map((search) => {
          const fresh = search.rows.filter(
            (row) => Date.parse(row.firstSeenAt) > sinceAt,
          ).length;
          return (
            <section
              key={search.id}
              className={styles["section"]}
              aria-labelledby={`week-search-${search.id}`}
            >
              <h2 id={`week-search-${search.id}`} className={styles["heading"]}>
                {search.query}
                {fresh ? (
                  <span className={styles["count"]}>
                    {countWord(fresh, "new")}
                  </span>
                ) : null}
              </h2>
              {search.rows.length ? (
                <ul className={styles["rows"]}>
                  {search.rows.map((row) => (
                    <SwipeRow
                      key={row.key}
                      row={row}
                      fresh={Date.parse(row.firstSeenAt) > sinceAt}
                      saved={savedIds.has(row.itemId)}
                      now={now}
                      onSave={() => toggleSave(row)}
                      onHide={() => hide(row)}
                    />
                  ))}
                </ul>
              ) : (
                <p className={styles["quiet"]}>
                  Nothing new in the last two weeks.
                </p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- the lead ---------- */

function Lead({
  view,
  searches,
  applications,
  sinceAt,
  firstLook,
  now,
}: {
  view: WeekView;
  searches: WeekView["searches"];
  applications: readonly WeekApplication[];
  sinceAt: number;
  firstLook: boolean;
  now: number;
}) {
  if (view.searches.length === 0 && applications.length === 0) {
    return null;
  }
  const fresh = new Map<string, WeekRow>();
  for (const row of searches.flatMap((search) => search.rows)) {
    if (Date.parse(row.firstSeenAt) > sinceAt) {
      fresh.set(row.key, row);
    }
  }
  const rows = [...fresh.values()];
  const when = firstLook ? "this week" : `since ${lookedLabel(sinceAt, now)}`;
  const moved = applications.filter(
    (a) =>
      a.answer === "applied" &&
      a.mark !== "closed" &&
      a.posting.state !== "open",
  ).length;
  const parts = [
    rows.length
      ? `${rows.length} new ${kindWord(rows, rows.length)} for your ${countWord(view.searches.length, "saved search", "saved searches")} ${when}.`
      : `Nothing new for your saved searches ${when}.`,
    view.savedChanges.length
      ? `${countWord(view.savedChanges.length, "thing you saved", "things you saved")} changed.`
      : "",
    moved
      ? `${countWord(moved, "job you applied to", "jobs you applied to")} changed at the source.`
      : "",
  ].filter(Boolean);
  const total = view.days.reduce((sum, count) => sum + count, 0);
  return (
    <LeadRow label="Your week" announce={parts.join(" ")}>
      <LeadSentence
        chart={
          <DayStrip
            label={`New matches for your saved searches: ${total} in twelve weeks.`}
            values={view.days}
            height={LEAD_CHART}
            scaled
            title="New matches a day"
            tip={(d) => ({
              when: DAY.format(now - (view.days.length - 1 - d) * DAY_MS),
              value: countWord(view.days[d] ?? 0, "new match", "new matches"),
            })}
          />
        }
      >
        {parts.join(" ")}
      </LeadSentence>
    </LeadRow>
  );
}

/* ---------- a row that swipes ---------- */

interface Drag {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  axis: "x" | "y" | null;
}

/**
 * One new match. Swipe right (or press the bookmark) to save it, left (or
 * press the cross) for "not for me". The row follows the finger; let go
 * past the line and it acts, short of it and it settles back.
 */
function SwipeRow({
  row,
  fresh,
  saved,
  now,
  onSave,
  onHide,
}: {
  row: WeekRow;
  fresh: boolean;
  saved: boolean;
  now: number;
  onSave: () => void;
  onHide: () => void;
}) {
  const [dx, setDx] = useState(0);
  const drag = useRef<Drag | null>(null);
  const moved = useRef(false);

  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest("button")) {
      return;
    }
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      axis: null,
    };
    moved.current = false;
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const at = drag.current;
    if (!at || at.id !== event.pointerId) {
      return;
    }
    const x = event.clientX - at.x;
    const y = event.clientY - at.y;
    if (at.axis === null) {
      if (Math.abs(x) < 8 && Math.abs(y) < 8) {
        return;
      }
      at.axis = Math.abs(x) > Math.abs(y) ? "x" : "y";
      if (at.axis === "x") {
        // Keeps the drag when the finger leaves the row; a pointer the
        // browser no longer tracks can't be captured, and the drag goes on.
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          /* not capturable */
        }
      }
    }
    if (at.axis === "x") {
      moved.current = true;
      setDx(Math.max(-160, Math.min(160, x)));
    }
  };
  const up = (event: PointerEvent<HTMLDivElement>) => {
    const at = drag.current;
    drag.current = null;
    if (!at || at.id !== event.pointerId || at.axis !== "x") {
      return;
    }
    if (dx >= SWIPE_ACT_PX) {
      onSave();
    } else if (dx <= -SWIPE_ACT_PX) {
      onHide();
    }
    setDx(0);
  };

  const side = dx > 0 ? "save" : dx < 0 ? "hide" : null;
  const armed = Math.abs(dx) >= SWIPE_ACT_PX;
  return (
    <li className={styles["swipe"]} data-side={side ?? undefined}>
      <div
        className={styles["under"]}
        aria-hidden
        data-armed={armed ? "" : undefined}
      >
        <span>
          <BookmarkSimple />
          {saved ? "Unsave" : "Save"}
        </span>
        <span>
          Not for me
          <X />
        </span>
      </div>
      <div
        className={styles["row"]}
        style={dx ? { transform: `translateX(${dx}px)` } : undefined}
        data-dragging={dx ? "" : undefined}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => {
          drag.current = null;
          setDx(0);
        }}
        onClickCapture={(event) => {
          if (moved.current) {
            event.preventDefault();
            event.stopPropagation();
            moved.current = false;
          }
        }}
      >
        <span className={styles["mark"]}>
          {fresh ? (
            <Freshness state="new" size="sm" label="New since you looked" />
          ) : null}
        </span>
        <div className={styles["text"]}>
          <Link href={row.path} className={styles["title"]} draggable={false}>
            {row.title}
          </Link>
          <span className={styles["meta"]}>
            {[row.organization, ...row.details].join(" · ")}
          </span>
        </div>
        <span className={styles["when"]}>{dayWord(row.firstSeenAt, now)}</span>
        <div className={styles["actions"]}>
          <Button
            size="icon"
            variant="ghost"
            aria-pressed={saved}
            aria-label={
              saved
                ? `Remove ${row.kind === "job" ? `${row.organization}’s openings` : row.title} from Saved`
                : `Save ${row.kind === "job" ? `${row.organization}’s openings` : row.title}`
            }
            onClick={onSave}
          >
            <BookmarkSimple weight={saved ? "fill" : "regular"} />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label={`Not for me: ${row.title}`}
            onClick={onHide}
          >
            <X />
          </Button>
        </div>
      </div>
    </li>
  );
}

/* ---------- what changed, what you applied to ---------- */

function ChangedRow({ change }: { change: WeekSavedChange }) {
  const was = new Set(change.was);
  const fresh = change.now.filter((fact) => !was.has(fact));
  return (
    <li className={styles["line"]}>
      <span className={styles["mark"]}>
        <Freshness
          state={change.change === "gone" ? "closed" : "new"}
          size="sm"
          label={change.change === "gone" ? "No longer listed" : "Changed"}
        />
      </span>
      <div className={styles["text"]}>
        <Link href={change.href} className={styles["title"]}>
          {change.title}
        </Link>
        <span className={styles["meta"]}>
          {change.change === "gone" ? (
            "No longer listed at its source"
          ) : (
            <>
              Now <span className={styles["now"]}>{fresh.join(" · ")}</span>
            </>
          )}
        </span>
      </div>
    </li>
  );
}

const POSTING_MARK: Record<
  WeekApplication["posting"]["state"],
  FreshnessState
> = {
  open: "current",
  closed: "closed",
  reposted: "new",
  "pay-posted": "new",
  "pay-changed": "new",
};

function postingWords(application: WeekApplication, now: number): string {
  const { state, at, pay } = application.posting;
  switch (state) {
    case "closed":
      return at ? `Posting came down ${dayWord(at, now)}` : "Posting came down";
    case "reposted":
      return at ? `Reposted ${dayWord(at, now)}` : "Reposted";
    case "pay-posted":
      return `Pay now posted: ${pay ?? ""}`;
    case "pay-changed":
      return `Pay now ${pay ?? ""}`;
    case "open":
      return "Still listed";
  }
}

/** Where the listing's state was read, and when: never our own judgment. */
function sourceWords(application: WeekApplication, now: number): string {
  const { source, checkedAt, state } = application.posting;
  const where =
    state === "closed"
      ? source
        ? `Gone from ${source}`
        : "Gone from the employer’s listing"
      : source
        ? `On ${source}`
        : "On the employer’s listing";
  return checkedAt ? `${where} · checked ${dayWord(checkedAt, now)}` : where;
}

function AppliedRow({
  application,
  now,
  onMark,
}: {
  application: WeekApplication;
  now: number;
  onMark: (application: WeekApplication, mark: WeekApplication["mark"]) => void;
}) {
  const changed = application.posting.state !== "open";
  const heard = application.mark === "heard-back";
  return (
    <li className={styles["line"]} data-applied="">
      <span className={styles["mark"]}>
        <Freshness
          state={POSTING_MARK[application.posting.state]}
          size="sm"
          label={postingWords(application, now)}
        />
      </span>
      <div className={styles["text"]}>
        <Link href={application.href} className={styles["title"]}>
          {application.title}
        </Link>
        <span className={styles["meta"]}>
          {application.employer}
          {application.answeredAt
            ? ` · applied ${dayWord(application.answeredAt, now)}`
            : ""}
        </span>
      </div>
      <div className={styles["said"]}>
        <span
          className={styles["state"]}
          data-changed={changed ? "" : undefined}
        >
          {changed ? null : <Check aria-hidden />}
          {postingWords(application, now)}
        </span>
        <span className={styles["meta"]}>{sourceWords(application, now)}</span>
      </div>
      <div className={styles["choices"]}>
        <Button
          size="sm"
          variant={heard ? "secondary" : "outline"}
          aria-pressed={heard}
          onClick={() => onMark(application, heard ? null : "heard-back")}
        >
          {heard ? <Check aria-hidden /> : null}
          Heard back
        </Button>
        <Button
          size="sm"
          variant="ghost"
          aria-label={`Close ${application.title}`}
          onClick={() => onMark(application, "closed")}
        >
          Close
        </Button>
      </div>
    </li>
  );
}

/* ---------- words ---------- */

function countWord(n: number, one: string, many = one): string {
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}

function kindWord(rows: readonly WeekRow[], n: number): string {
  const jobs = rows.every((row) => row.kind === "job");
  const events = rows.every((row) => row.kind === "event");
  return jobs
    ? n === 1
      ? "role"
      : "roles"
    : events
      ? n === 1
        ? "event"
        : "events"
      : n === 1
        ? "match"
        : "matches";
}

/** "Today", "Mon", else "Dec 2". */
function dayWord(iso: string, now: number): string {
  const at = Date.parse(iso);
  const day = (ms: number) => DAY.format(ms);
  if (day(at) === day(now)) {
    return "today";
  }
  if (day(at) === day(now - DAY_MS)) {
    return "yesterday";
  }
  return now - at < 6 * DAY_MS ? lookedLabel(at, now) : day(at);
}
