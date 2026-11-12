"use client";

// The foundation's parts, one for each thing on the Frontier Instrument
// board's 00 Foundation: media, keys, checks, the one move, the marks that
// measure, and the bar every screen sits under.

import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { usePathname } from "next/navigation";
import { Link } from "next-view-transitions";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type ReactNode,
} from "react";

import type { PendingQuestion } from "./contracts";
import styles from "./Instrument.module.css";
import type { PanelLine, PersonRef } from "./tableModel";
import type { Answer, ProfileActions } from "./useProfile";

import { geist, geistMono } from "@/fonts/geist";
import { builderProfileStartPath } from "@/lib/builderProfileGuard";
import { authorizedRequest } from "@/lib/http/clientRequest";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/app", label: "Projects" },
  { href: "/app/people", label: "People" },
  { href: "/app/calls", label: "Calls" },
  { href: "/app/team", label: "Team" },
] as const;

const DATE = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  timeZone: "America/New_York",
});
const TIME = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/New_York",
});

/** Line icons, drawn at 16 with a 1.75 stroke. Paths follow Lucide (ISC). */
const ICONS = {
  search: ["M21 21l-4.3-4.3", "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z"],
  plus: ["M5 12h14", "M12 5v14"],
  check: ["M20 6 9 17l-5-5"],
  minus: ["M5 12h14"],
  lock: [
    "M7 11V7a5 5 0 0 1 10 0v4",
    "M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z",
  ],
  chevronDown: ["m6 9 6 6 6-6"],
  chevronRight: ["m9 18 6-6-6-6"],
  external: [
    "M15 3h6v6",
    "M10 14 21 3",
    "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",
  ],
  eyeOff: [
    "M10.7 5.1A10.7 10.7 0 0 1 12 5c7 0 10 7 10 7a13.2 13.2 0 0 1-1.7 2.7",
    "M6.6 6.6A13.5 13.5 0 0 0 2 12s3 7 10 7a9.7 9.7 0 0 0 5.4-1.6",
    "M14.1 14.1a3 3 0 1 1-4.2-4.2",
    "m2 2 20 20",
  ],
  link: [
    "M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.8 1.7",
    "M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7",
  ],
  x: ["M18 6 6 18", "m6 6 12 12"],
} as const;

export function Icon({
  name,
  size = 16,
}: {
  name: keyof typeof ICONS;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === "check" || name === "minus" ? 2.5 : 1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {ICONS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

/** The date and the minute, in Buffalo. Blank until mounted, so it never mismatches. */
function Clock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <span className={cn(styles["mono"], styles["clock"])}>
      {now
        ? `${DATE.format(now).replace(",", "")} · ${TIME.format(now)}`.toLowerCase()
        : ""}
    </span>
  );
}

/** How a floating thing arrives and leaves: a short rise, a shorter fall. */
export const FLOAT = {
  initial: { opacity: 0, y: -6, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -4, scale: 0.98 },
  transition: { type: "spring", stiffness: 520, damping: 36, mass: 0.7 },
} as const;

export interface Said {
  readonly text: string;
  /** Puts back what was just done. Offered for a few seconds. */
  readonly undo?: (() => void) | undefined;
}

const SayContext = createContext<(said: Said) => void>(() => undefined);

/** Say what just happened, in the dark capsule at the foot of the screen. */
export function useSay(): (said: Said) => void {
  return useContext(SayContext);
}

const SAID_FOR_MS = 4200;

/** The field every profile screen sits on, with the one bar across its top. */
export function Screen({
  you,
  crumb,
  children,
}: {
  /** The signed-in person, for their face in the bar. */
  you?: PersonRef | undefined;
  /** Set on a screen one level in: the bar shows where you are instead of the nav. */
  crumb?: string | undefined;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [said, setSaid] = useState<(Said & { id: number }) | null>(null);
  const timer = useRef<number | null>(null);
  const say = useCallback((next: Said) => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
    }
    setSaid({ ...next, id: Date.now() });
    timer.current = window.setTimeout(() => setSaid(null), SAID_FOR_MS);
  }, []);
  useEffect(() => {
    if (!said?.undo) {
      return undefined;
    }
    const { undo } = said;
    function onKey(event: KeyboardEvent) {
      const typing =
        event.target instanceof HTMLElement &&
        ["INPUT", "TEXTAREA"].includes(event.target.tagName);
      if (event.key === "z" && !typing && !event.metaKey && !event.ctrlKey) {
        undo();
        setSaid(null);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [said]);
  return (
    <div className={cn(styles["screen"], geist.variable, geistMono.variable)}>
      <header className={styles["bar"]}>
        <div className={styles["barLeft"]}>
          {crumb ? (
            <span className={styles["crumb"]}>
              <Link href="/app" className={styles["wordmark"]}>
                Buffalo Projects
              </Link>
              <Icon name="chevronRight" size={14} />
              <span>{crumb}</span>
            </span>
          ) : (
            <>
              <Link href="/" className={styles["wordmark"]}>
                Buffalo Projects
              </Link>
              <nav className={styles["nav"]} aria-label="Your profile">
                {NAV.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={pathname === item.href ? "page" : undefined}
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            </>
          )}
        </div>
        <div className={styles["barRight"]}>
          <Clock />
          <Link href="/app/settings" aria-label="Settings">
            <Face
              person={you ?? { name: "You", initials: "Y", photo: null }}
              size={28}
            />
          </Link>
        </div>
      </header>
      <SayContext.Provider value={say}>
        <main>{children}</main>
      </SayContext.Provider>
      <div className={styles["sayHolder"]} role="status" aria-live="polite">
        <AnimatePresence>
          {said ? (
            <m.div
              key={said.id}
              className={styles["capsule"]}
              data-size="small"
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={FLOAT.transition}
            >
              <span style={{ color: "var(--fi-on-dark)" }}>{said.text}</span>
              {said.undo ? (
                <button
                  type="button"
                  onClick={() => {
                    said.undo?.();
                    setSaid(null);
                  }}
                >
                  Undo
                  <Key on="dark">z</Key>
                </button>
              ) : null}
            </m.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}

/**
 * A number that counts up to its value when it first appears, and steps to a
 * new one when it changes. Still when the person asks for less motion.
 */
export function Count({ to }: { to: number }) {
  const still = useReducedMotion();
  const [shown, setShown] = useState(still ? to : 0);
  const from = useRef(0);
  useEffect(() => {
    if (still) {
      from.current = to;
      setShown(to);
      return undefined;
    }
    const start = performance.now();
    const begin = from.current;
    let frame = 0;
    const tick = (now: number) => {
      const part = Math.min(1, (now - start) / 520);
      const eased = 1 - (1 - part) ** 3;
      setShown(Math.round(begin + (to - begin) * eased));
      if (part < 1) {
        frame = window.requestAnimationFrame(tick);
      } else {
        from.current = to;
      }
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [still, to]);
  return <>{shown.toLocaleString("en-US")}</>;
}

/** A picture that falls back to what is under it when it can't be loaded. */
function Picture({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? null : (
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={styles["arrive"]}
    />
  );
}

const pictures = new Map<string, Promise<string | null>>();
/** Pictures already loaded, so a screen arriving later draws them at once. */
const loaded = new Map<string, string>();

/** One of the person's own project pictures, read with their sign-in. */
function ownPicture(path: string): Promise<string | null> {
  const known = pictures.get(path);
  if (known) {
    return known;
  }
  const loading = authorizedRequest(path)
    .then((response) => response.blob())
    .then((blob) => {
      const url = URL.createObjectURL(blob);
      loaded.set(path, url);
      return url;
    })
    .catch(() => null);
  pictures.set(path, loading);
  return loading;
}

/**
 * The picture a project's own page offers, filling whatever holds it. Draws
 * nothing until it has loaded, so what is under it shows meanwhile.
 */
export function OwnPicture({ path, alt = "" }: { path: string; alt?: string }) {
  // Only our own routes need the sign-in. A picture the owner put up is at an
  // address that shows it to whoever holds it.
  const own = path.startsWith("/api/");
  const [fetched, setFetched] = useState<string | null>(
    loaded.get(path) ?? null,
  );
  useEffect(() => {
    if (!own) {
      return undefined;
    }
    let live = true;
    void ownPicture(path).then((arrived) => {
      if (live) {
        setFetched(arrived);
      }
    });
    return () => {
      live = false;
    };
  }, [own, path]);
  const url = own ? fetched : path;
  return url ? <img src={url} alt={alt} className={styles["arrive"]} /> : null;
}

/**
 * A project, shown as the picture its own page offers. Without one, its
 * site's mark; without that, its first letter on the sunk ground.
 */
export function Thumb({
  name,
  picture,
  mark,
  size = "row",
  morph,
}: {
  /** A name shared with the same picture on another screen: it travels there. */
  morph?: string | undefined;
  name: string;
  picture?: string | null | undefined;
  mark?: string | null | undefined;
  size?: "row" | "cover" | "tile";
}) {
  return (
    <span
      className={styles["thumb"]}
      data-size={size}
      data-mark={!picture && Boolean(mark)}
      style={morph ? { viewTransitionName: morph } : undefined}
      aria-hidden
    >
      {name.trim()[0]?.toUpperCase()}
      {picture ? (
        <OwnPicture path={picture} />
      ) : mark ? (
        <span
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "inherit",
          }}
        >
          <MarkPicture src={mark} />
        </span>
      ) : null}
    </span>
  );
}

function MarkPicture({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? null : (
    <img
      src={src}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}

/** A person: their own picture when their login is known, else their initials. */
export function Face({
  person,
  size = 24,
  ring,
}: {
  person: PersonRef;
  size?: 18 | 22 | 24 | 28 | 44 | 56 | 96;
  /** The blue ring: this one is live right now. */
  ring?: boolean;
}) {
  return (
    <span
      className={styles["face"]}
      data-size={size}
      data-ring={ring ? "true" : undefined}
      title={person.name}
      aria-hidden
    >
      {person.anyone ? <Icon name="link" size={size >= 44 ? 18 : 11} /> : null}
      {person.anyone ? null : person.initials}
      {person.photo ? <Picture src={person.photo} /> : null}
    </span>
  );
}

/** A key cap. `on` says what it sits on, which decides how it is cut. */
export function Key({
  children,
  on,
}: {
  children: string;
  on?: "sunk" | "dark" | "darker" | "blue";
}) {
  return (
    <kbd className={styles["key"]} data-on={on} aria-hidden>
      {children}
    </kbd>
  );
}

export function Check({ state }: { state: "off" | "on" | "some" }) {
  return (
    <span className={styles["check"]} data-state={state} aria-hidden>
      {state === "on" ? (
        <Icon name="check" size={12} />
      ) : state === "some" ? (
        <Icon name="minus" size={12} />
      ) : null}
    </span>
  );
}

/** The one move on a surface. `working` and `done` are its last two states. */
export function Move({
  children,
  hint,
  working,
  size,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  hint?: string;
  /** What it is doing, in a word, while it does it: "Sending". */
  working?: string | undefined;
  size?: "small";
}) {
  return (
    <button
      type="button"
      {...rest}
      className={styles["primary"]}
      data-size={size}
      data-state={working ? "working" : undefined}
      disabled={rest.disabled === true || Boolean(working)}
    >
      {working ?? children}
      {hint && !working ? <Key on="blue">{hint}</Key> : null}
    </button>
  );
}

/** A number with its unit beside it, both in mono. */
export function Readout({
  value,
  unit,
  small,
}: {
  value: number;
  unit: string;
  small?: boolean;
}) {
  return (
    <span
      className={styles["readoutPair"]}
      data-size={small ? "small" : undefined}
    >
      <span>
        <Count to={value} />
      </span>
      <span>{unit}</span>
    </span>
  );
}

function levelOf(count: number, most: number, levels: number): number {
  return count === 0
    ? 0
    : Math.max(1, Math.min(levels, Math.ceil((count / most) * levels)));
}

/** A bar's height and its place in line, which is how long it waits to grow. */
function at(index: number, height: number | undefined): CSSProperties {
  // SAFETY: a custom property is a valid style key that React's type omits.
  return { height, "--i": index } as CSSProperties;
}

/** Twelve weeks as bars: height and tone are the count, the last one is now. */
export function Bars({
  weeks,
  label,
}: {
  weeks: readonly number[];
  label: string;
}) {
  const most = Math.max(1, ...weeks);
  return (
    <span className={styles["bars"]} role="img" aria-label={label}>
      {weeks.map((count, index) => (
        <span
          key={index}
          data-level={levelOf(count, most, 3)}
          data-now={index === weeks.length - 1}
          style={at(
            index,
            count === 0
              ? undefined
              : Math.max(7, Math.round((count / most) * 24)),
          )}
        />
      ))}
    </span>
  );
}

const MONTH_DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "America/New_York",
});

/**
 * Every day for twelve weeks, today last. Resting on a day reads it out
 * (the stylesheet draws that from each day's `data-read`). The axis names
 * each month where it begins.
 */
export function DayBars({
  days,
  nowMs,
}: {
  days: readonly number[];
  nowMs: number;
}) {
  const most = Math.max(1, ...days);
  const dateOf = (index: number) =>
    new Date(nowMs - (days.length - 1 - index) * 86_400_000);
  const months = days
    .map((_, index) => ({ index, date: dateOf(index) }))
    .filter(
      ({ date, index }) =>
        index < days.length - 12 &&
        MONTH_DAY.format(date).split(" ")[1] === "1",
    );
  return (
    <div>
      <div
        className={styles["days"]}
        role="img"
        aria-label={`Opens per day for ${days.length} days`}
      >
        {days.map((count, index) => (
          <span
            key={index}
            data-level={levelOf(count, most, 4)}
            data-now={index === days.length - 1}
            data-read={`${MONTH_DAY.format(dateOf(index))} · ${count} ${count === 1 ? "open" : "opens"}`}
          >
            <i
              style={at(
                index,
                count === 0
                  ? undefined
                  : Math.max(8, Math.round((count / most) * 64)),
              )}
            />
          </span>
        ))}
      </div>
      <div className={cn(styles["axis"], styles["mono"])} aria-hidden>
        {months.map(({ index, date }) => (
          <span
            key={index}
            style={{ left: `${((index + 0.5) / days.length) * 100}%` }}
          >
            {MONTH_DAY.format(date)}
          </span>
        ))}
        <span>Today</span>
      </div>
    </div>
  );
}

/** What a screen says when it has no table to show yet. */
export function Standby({
  status,
  onRetry,
}: {
  status: "loading" | "error" | "no-profile";
  onRetry: () => void;
}) {
  return (
    <div
      className={styles["states"]}
      role={status === "error" ? "alert" : "status"}
      aria-busy={status === "loading"}
    >
      {status === "loading" ? (
        <>
          <p className={styles["statement"]}>Reading your record</p>
          <p className={styles["mono"]}>projects · people · calls</p>
        </>
      ) : status === "error" ? (
        <>
          <p className={styles["statement"]}>It didn’t load.</p>
          <p className={styles["muted"]}>
            Nothing was lost. Check your connection.
          </p>
          <div className={styles["actions"]}>
            <Move onClick={onRetry}>Try again</Move>
          </div>
        </>
      ) : (
        <>
          <p className={styles["statement"]}>
            You manage a page, but have no profile of your own.
          </p>
          <p className={styles["muted"]}>
            Add one and your projects start here.
          </p>
          <div className={styles["actions"]}>
            <Link
              href={builderProfileStartPath("/app")}
              className={styles["primary"]}
            >
              Add your profile
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

/** One question, answered in place: write back, say yes, or leave it. */
export function Reply({
  question,
  onAnswer,
}: {
  question: PendingQuestion;
  onAnswer: ProfileActions["answer"];
}) {
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const writing = question.onYes?.kind === "reply";

  async function answer(choice: Answer) {
    setBusy(true);
    setFailed(false);
    try {
      await onAnswer(question, choice, reply.trim());
      setReply("");
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles["block"]}>
      {writing ? (
        <label className={styles["well"]}>
          <span className={styles["mono"]}>
            your answer · they see only this
          </span>
          <textarea
            rows={2}
            maxLength={2000}
            value={reply}
            onChange={(event) => setReply(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                (event.metaKey || event.ctrlKey) &&
                reply.trim()
              ) {
                void answer("yes");
              }
            }}
          />
        </label>
      ) : null}
      <div className={styles["actions"]}>
        <Move
          hint={writing ? "⌘↵" : "↵"}
          working={busy ? "Sending" : undefined}
          disabled={writing && !reply.trim()}
          onClick={() => void answer("yes")}
        >
          {question.yes}
        </Move>
        {writing ? (
          <button
            type="button"
            className={styles["quiet"]}
            disabled={busy}
            onClick={() => void answer("decline")}
          >
            Decline
          </button>
        ) : null}
        <span className={styles["mono"]} role={failed ? "alert" : undefined}>
          {failed ? "that didn’t go through" : question.context.toLowerCase()}
        </span>
      </div>
    </div>
  );
}

function LineMove({
  line,
  actions,
}: {
  line: PanelLine;
  actions: ProfileActions;
}) {
  const say = useSay();
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const question = line.question;
  if (line.action) {
    return line.action.href.startsWith("/") ? (
      <Link href={line.action.href} className={styles["textMove"]}>
        {line.action.label}
      </Link>
    ) : (
      <a
        href={line.action.href}
        target="_blank"
        rel="noreferrer"
        className={styles["textMove"]}
      >
        {line.action.label}
      </a>
    );
  }
  if (
    question &&
    question.onYes?.kind !== "reply" &&
    question.onYes?.kind !== "seen"
  ) {
    return (
      <button
        type="button"
        className={styles["quiet"]}
        data-size="small"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          actions
            .answer(question, "yes")
            .catch(() => say({ text: "That didn’t save. Nothing changed." }))
            .finally(() => setBusy(false));
        }}
      >
        {question.yes}
      </button>
    );
  }
  if (!line.linkFor && !line.takeBack) {
    return null;
  }
  const exchangeId = line.linkFor ?? line.takeBack ?? "";
  return link ? (
    <span className={styles["well"]}>
      <input
        readOnly
        value={link}
        aria-label="Link to send"
        className={styles["linkField"]}
        onFocus={(event) => event.currentTarget.select()}
      />
    </span>
  ) : (
    <span className={styles["actions"]} style={{ gap: 4, flex: "none" }}>
      <button
        type="button"
        className={styles["quiet"]}
        data-size="small"
        onClick={() => {
          void actions.link(exchangeId).then(
            (url) => {
              setLink(url);
              void navigator.clipboard.writeText(url).then(
                () => say({ text: "Their link is copied" }),
                () => undefined,
              );
            },
            () => setLink(null),
          );
        }}
      >
        <Icon name="link" size={14} />
        Copy their link
      </button>
      {line.takeBack ? (
        <button
          type="button"
          className={styles["quiet"]}
          data-size="small"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void actions
              .takeBack(exchangeId)
              .then(() => say({ text: "Taken back. Their link is closed." }))
              .finally(() => setBusy(false));
          }}
        >
          Take back
        </button>
      ) : null}
    </span>
  );
}

/** Lines under a person: what it is, who and when, and one move. */
export function Lines({
  lines,
  actions,
  label,
}: {
  lines: readonly PanelLine[];
  actions: ProfileActions;
  label: string;
}) {
  return (
    <ul className={styles["lines"]} aria-label={label}>
      {lines.map((line) => (
        <li key={line.id} className={styles["line"]}>
          <span className={styles["lineText"]}>
            <span className={styles["lead"]}>{line.lead}</span>
            <span className={styles["lineMeta"]}>
              {line.state ? (
                <span
                  key={line.state.word}
                  className={`${styles["word"]} ${styles["swap"]}`}
                  data-tone={line.state.tone}
                >
                  {line.state.word}
                </span>
              ) : null}
              <span className={styles["mono"]}>
                {[line.detail, line.note]
                  .filter(Boolean)
                  .join(" · ")
                  .toLowerCase()}
              </span>
            </span>
          </span>
          <LineMove line={line} actions={actions} />
        </li>
      ))}
    </ul>
  );
}
