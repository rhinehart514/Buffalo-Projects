"use client";

// The foundation's parts, one for each thing on the Frontier Instrument
// board's 00 Foundation: media, keys, checks, the one move, the marks that
// measure, and the bar every screen sits under.

import { AnimatePresence, m, useReducedMotion } from "motion/react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Link, useTransitionRouter } from "next-view-transitions";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type AnimationEvent,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";

import type { PendingQuestion } from "./contracts";
import { DOCK_ITEMS, keyTarget } from "./dock/contract";
import { Dock, DOCK_WIDTH } from "./dock/Dock";
import "@/tokens/profileInstrument.css";
import styles from "./Instrument.module.css";
import { shortcutAllowed } from "./keys";
import type { PanelLine, PersonRef } from "./tableModel";
import type { Answer, ProfileActions } from "./useProfile";
import { showView } from "./view";

import { builderProfileStartPath } from "@/lib/builderProfileGuard";
import { authorizedRequest } from "@/lib/http/clientRequest";
import { cn } from "@/lib/utils";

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

/** Line icons on a 24 grid. Paths follow Lucide (ISC). */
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

/**
 * The stroke in screen pixels, whatever the size: it tracks the weight of
 * the words beside it. Medium (2) beside 500 text, the default; regular
 * (1.5) beside 400 text, such as a note or what you type.
 */
const STROKE = { regular: 1.5, medium: 2 } as const;

/** Sizes sit on one grid: 12 beside small words, 14 in a 32-high control, 16 in a 40-high one. */
export function Icon({
  name,
  size = 16,
  weight = "medium",
}: {
  name: keyof typeof ICONS;
  size?: 12 | 14 | 16 | 18;
  weight?: keyof typeof STROKE;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={STROKE[weight]}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {ICONS[name].map((d) => (
        <path key={d} d={d} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}

/** The date and the minute, in Buffalo. Blank until mounted, so it never mismatches. */
export function Clock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <span className={cn(styles["mono"], styles["clock"])}>
      {now ? `${DATE.format(now).replace(",", "")} · ${TIME.format(now)}` : ""}
    </span>
  );
}

/** How a floating thing arrives and leaves: a short rise, a shorter fall. */
export const FLOAT = {
  initial: { opacity: 0, y: -6 },
  animate: { opacity: 1, y: 0 },
  // Leaving is shorter and smaller than arriving.
  exit: {
    opacity: 0,
    y: -4,
    transition: { duration: 0.15, ease: "easeOut" },
  },
  // 180 ms: a panel is there when you look for it, and moves nothing under it.
  transition: { duration: 0.18, ease: [0.2, 0.8, 0.2, 1] },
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
/** An offer to undo stays long enough to reach. */
const UNDO_FOR_MS = 20_000;

/**
 * Give focus back to whatever had it when this mounted, once it unmounts: a
 * panel or menu closing returns you to what opened it. Only when focus was
 * still inside it or fell to the page, never away from somewhere you went.
 */
export function useReturnFocus(inside: {
  readonly current: HTMLElement | null;
}) {
  useEffect(() => {
    const from = document.activeElement;
    const node = inside.current;
    return () => {
      const now = document.activeElement;
      const lost = !now || now === document.body || node?.contains(now);
      if (lost && from instanceof HTMLElement && from.isConnected) {
        from.focus();
      }
    };
  }, [inside]);
}

/**
 * An action that can't be undone, asked twice in place: the first press
 * turns it into the real move and a way to keep things as they are.
 */
export function ConfirmButton({
  label,
  confirm,
  keep = "Keep",
  busy,
  size = "small",
  onConfirm,
}: {
  label: string;
  /** The second press, saying exactly what happens. */
  confirm: string;
  keep?: string;
  busy?: boolean;
  /** Small in a line of text; regular beside other moves. */
  size?: "small" | "regular";
  onConfirm: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const sure = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const asked = useRef(false);
  const confirmBox = useRef<HTMLSpanElement>(null);
  // Escape keeps things as they are, and goes no further.
  useEffect(() => {
    const node = confirmBox.current;
    if (!asking || !node) {
      return undefined;
    }
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        setAsking(false);
      }
    };
    node.addEventListener("keydown", onKey);
    return () => node.removeEventListener("keydown", onKey);
  }, [asking]);
  useEffect(() => {
    if (asking) {
      asked.current = true;
      sure.current?.focus();
    } else if (asked.current) {
      first.current?.focus();
    }
  }, [asking]);
  return asking ? (
    <span ref={confirmBox} className={styles["teamConfirm"]}>
      <button
        ref={sure}
        type="button"
        className={styles["quiet"]}
        data-size={size === "small" ? "small" : undefined}
        data-tone="bad"
        disabled={busy}
        onClick={onConfirm}
      >
        {confirm}
      </button>
      <button
        type="button"
        className={styles["quiet"]}
        data-size={size === "small" ? "small" : undefined}
        onClick={() => setAsking(false)}
      >
        {keep}
      </button>
    </span>
  ) : (
    <button
      ref={first}
      type="button"
      className={styles["quiet"]}
      data-size={size === "small" ? "small" : undefined}
      disabled={busy}
      onClick={() => setAsking(true)}
    >
      {label}
    </button>
  );
}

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
  const router = useTransitionRouter();
  const [said, setSaid] = useState<
    (Said & { id: number; from: Element | null }) | null
  >(null);
  const timer = useRef<number | null>(null);
  const hold = useCallback(() => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);
  const release = useCallback(
    (undoable: boolean) => {
      hold();
      timer.current = window.setTimeout(
        () => setSaid(null),
        undoable ? UNDO_FOR_MS : SAID_FOR_MS,
      );
    },
    [hold],
  );
  // The last thing that had focus: a button that went busy (and so lost
  // focus) while its action ran is still where an Undo should return.
  const lastFocus = useRef<Element | null>(null);
  useEffect(() => {
    function onFocusIn(event: FocusEvent) {
      if (event.target instanceof Element) {
        lastFocus.current = event.target;
      }
    }
    document.addEventListener("focusin", onFocusIn);
    return () => document.removeEventListener("focusin", onFocusIn);
  }, []);
  const say = useCallback(
    (next: Said) => {
      // Where focus was, so an Undo pressed in the capsule can go back there.
      const now = document.activeElement;
      const from = now && now !== document.body ? now : lastFocus.current;
      setSaid({ ...next, id: Date.now(), from });
      release(Boolean(next.undo));
    },
    [release],
  );
  useEffect(() => {
    if (!said?.undo) {
      return undefined;
    }
    const { undo } = said;
    function onKey(event: KeyboardEvent) {
      if (event.key === "z" && shortcutAllowed(event)) {
        undo();
        setSaid(null);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [said]);
  // 1 2 3 are Projects, People and Calls (views of /app), 4 is Team. Never while you type, and
  // never while a panel or menu is open (the sharing menu's 1–4 are its own).
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = keyTarget(event.key);
      if (
        !target ||
        event.repeat ||
        event.shiftKey ||
        !shortcutAllowed(event) ||
        document.querySelector("[role=dialog], [role=menu], dialog[open]")
      ) {
        return;
      }
      event.preventDefault();
      if ("view" in target && window.location.pathname === "/app") {
        showView(target.view);
      } else if (
        target.href !==
        window.location.pathname + window.location.search
      ) {
        router.push(target.href);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);
  // The entrance plays once per visit. A beat after its last chunk starts,
  // the screen counts as entered and the stylesheet drops the entrance, so a
  // layout switch, a filter or a remount after that appears at once.
  const [entered, setEntered] = useState(false);
  const enterTimer = useRef<number | null>(null);
  const onAnimationStart = useCallback(
    (event: AnimationEvent<HTMLDivElement>) => {
      if (entered || !event.animationName.includes("fiEnter")) {
        return;
      }
      if (enterTimer.current !== null) {
        window.clearTimeout(enterTimer.current);
      }
      enterTimer.current = window.setTimeout(() => setEntered(true), 700);
    },
    [entered],
  );
  useEffect(
    () => () => {
      if (enterTimer.current !== null) {
        window.clearTimeout(enterTimer.current);
      }
    },
    [],
  );
  return (
    <div
      className={styles["screen"]}
      data-instrument=""
      data-dock=""
      data-entered={entered ? "" : undefined}
      onAnimationStart={onAnimationStart}
      style={{ "--fi-dock-w": `${DOCK_WIDTH}px` } as CSSProperties}
    >
      {/* The first stop: past the dock, straight to the page. */}
      <a href="#fi-main" className={styles["skip"]}>
        Skip to content
      </a>
      <Dock items={DOCK_ITEMS} pathname={pathname} you={you} />
      {crumb ? (
        <nav className={styles["bar"]} aria-label="Breadcrumb">
          <span className={styles["crumb"]}>
            <Link href="/app">Projects</Link>
            <Icon name="chevronRight" size={14} />
            <span aria-current="page">{crumb}</span>
          </span>
        </nav>
      ) : null}
      <SayContext.Provider value={say}>
        <main id="fi-main" tabIndex={-1}>
          {children}
        </main>
      </SayContext.Provider>
      <div className={styles["sayHolder"]} role="status" aria-live="polite">
        <AnimatePresence>
          {said ? (
            <m.div
              key={said.id}
              className={styles["capsule"]}
              data-size="small"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={FLOAT.exit}
              transition={FLOAT.transition}
              onPointerEnter={hold}
              onPointerLeave={() => release(Boolean(said.undo))}
              onFocus={hold}
              onBlur={() => release(Boolean(said.undo))}
            >
              <span style={{ color: "var(--fi-on-dark)" }}>{said.text}</span>
              {said.undo ? (
                <button
                  type="button"
                  onClick={() => {
                    const back = said.from;
                    said.undo?.();
                    setSaid(null);
                    if (
                      back instanceof HTMLElement &&
                      back !== document.body &&
                      back.isConnected
                    ) {
                      back.focus();
                    } else {
                      document.getElementById("fi-main")?.focus();
                    }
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

/** Picture addresses already drawn once on this visit. */
const shown = new Set<string>();
/** Marks that had no picture to give: not asked for again on this visit. */
const missed = new Set<string>();

type PictureState = "waiting" | "shown" | "failed";

/**
 * A picture over what is under it. The first time it loads it fades in;
 * every time after (a menu reopened, a layout switched) it is simply there.
 * If it can't be loaded it draws nothing, and what is under it stays.
 */
function Arriving({
  src,
  alt = "",
  lazy,
}: {
  src: string;
  alt?: string;
  lazy?: boolean;
}) {
  const [state, setState] = useState<PictureState>(
    shown.has(src) ? "shown" : "waiting",
  );
  return state === "failed" ? null : (
    <img
      src={src}
      alt={alt}
      loading={lazy ? "lazy" : undefined}
      decoding="async"
      referrerPolicy="no-referrer"
      className={styles["arrive"]}
      data-shown={state === "shown" ? "" : undefined}
      onLoad={() => {
        shown.add(src);
        setState("shown");
      }}
      onError={() => setState("failed")}
    />
  );
}

/** A person's picture, falling back to their initials under it. */
function Picture({ src }: { src: string }) {
  return <Arriving key={src} src={src} lazy />;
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
  return url ? <Arriving key={url} src={url} alt={alt} /> : null;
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
  // The mark covers the letter only once it has drawn; until then, or if it
  // never does, the first letter shows on the sunk ground.
  const [markState, setMarkState] = useState<PictureState>(
    mark && shown.has(mark)
      ? "shown"
      : mark && missed.has(mark)
        ? "failed"
        : "waiting",
  );
  const showMark = !picture && Boolean(mark) && markState !== "failed";
  return (
    <span
      className={styles["thumb"]}
      data-size={size}
      data-mark={showMark}
      style={morph ? { viewTransitionName: morph } : undefined}
      aria-hidden
    >
      {name.trim()[0]?.toUpperCase()}
      {picture ? (
        <OwnPicture path={picture} />
      ) : mark && showMark ? (
        <span
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: markState === "shown" ? "inherit" : undefined,
          }}
        >
          <img
            src={mark}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            onLoad={() => {
              shown.add(mark);
              setMarkState("shown");
            }}
            onError={() => {
              missed.add(mark);
              setMarkState("failed");
            }}
          />
        </span>
      ) : null}
    </span>
  );
}

/**
 * An event's cover inside its frame. Until the picture has drawn, and if it
 * never does, the host's first letter shows on the frame's sunk ground, never
 * a dark block; once it has drawn the letter goes, so a cover with clear
 * parts never shows it through. Our own pictures come through the image route
 * at twice the frame's size, so a small cover stays sharp.
 */
export function CoverImage({
  src,
  host,
}: {
  src?: string | null | undefined;
  host: string;
}) {
  const [state, setState] = useState<PictureState>("waiting");
  const props = {
    onLoad: () => setState("shown"),
    onError: () => setState("failed"),
  };
  return (
    <>
      {state === "shown" ? null : host.trim()[0]?.toUpperCase()}
      {!src || state === "failed" ? null : src.startsWith("/") &&
        !src.startsWith("/api/") ? (
        // Frames are at most 36 px wide: 72 is the 2x the route serves.
        <Image {...props} alt="" src={src} fill sizes="72px" />
      ) : (
        <img {...props} alt="" src={src} loading="lazy" />
      )}
    </>
  );
}

/** A native select dressed as a chip, with the instrument's own chevron. */
export function ChipSelect({
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className={styles["chipSelect"]}>
      <select {...rest} className={styles["chip"]}>
        {children}
      </select>
      <Icon name="chevronDown" size={14} />
    </span>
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
      {person.anyone ? <Icon name="link" size={size >= 44 ? 18 : 12} /> : null}
      {person.anyone ? null : person.initials}
      {person.photo ? <Picture src={person.photo} /> : null}
    </span>
  );
}

/**
 * Your team's agent: a rounded square (a circle is a person) in the dark ink,
 * with a prompt in it. One glyph everywhere it acts. `working` breathes the
 * cursor; the caller's word says the rest.
 */
export function AgentFace({
  size = 20,
  working,
}: {
  size?: 18 | 20 | 24 | 28;
  working?: boolean;
}) {
  return (
    <span
      className={styles["agentFace"]}
      data-size={size}
      data-working={working ? "true" : undefined}
      aria-hidden
    >
      <svg
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m4.5 5.5 3 2.5-3 2.5" />
        <path d="M9 11h3" data-cursor="" />
      </svg>
    </span>
  );
}

/**
 * An empty place: one line, then the one thing to do about it with its key.
 * The action is a link when it goes somewhere and a button when it acts here.
 */
export function EmptyLine({
  text,
  action,
  hint,
  href,
  onAct,
}: {
  text: string;
  action?: string;
  /** The key that does it from anywhere on the screen. */
  hint?: string;
  href?: string;
  onAct?: () => void;
}) {
  const inside = action ? (
    <>
      {action}
      {hint ? <Key>{hint}</Key> : null}
    </>
  ) : null;
  return (
    <p className={styles["emptyLine"]}>
      <span>{text}</span>
      {inside && href ? (
        <Link href={href} className={styles["emptyAction"]}>
          {inside}
        </Link>
      ) : inside ? (
        <button type="button" className={styles["emptyAction"]} onClick={onAct}>
          {inside}
        </button>
      ) : null}
    </p>
  );
}

/** One choice in a list: its name, and one line of what it does. */
export function Choice({
  name,
  what,
  disabled,
  onPick,
}: {
  name: string;
  what: string;
  disabled?: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      className={styles["choice"]}
      disabled={disabled}
      onClick={onPick}
    >
      <span className={styles["teamName"]}>{name}</span>
      <span className={styles["choiceWhat"]}>{what}</span>
    </button>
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
        <span>today</span>
      </div>
    </div>
  );
}

/** What a screen says when it has no table to show yet. */
export function Standby({
  status,
  what = "your projects",
  detail,
  exits = false,
  onRetry,
}: {
  status: "loading" | "error" | "no-profile";
  /** What this screen reads, as it is named when it fails: "your calls". */
  what?: string;
  /** One line on what went wrong, when it is known. */
  detail?: string | null | undefined;
  /** Offer the screens that don't need this read, when it can't be had. */
  exits?: boolean;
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
          <h1 className={styles["statement"]}>Loading {what}</h1>
          <p className={styles["mono"]}>projects · people · calls</p>
        </>
      ) : status === "error" ? (
        <>
          {/* Blame the connection only when the browser says it is offline. */}
          {typeof navigator !== "undefined" && !navigator.onLine ? (
            <>
              <h1 className={styles["statement"]}>You’re offline.</h1>
              <p className={styles["muted"]}>Reconnect, then try again.</p>
            </>
          ) : (
            <>
              <h1 className={styles["statement"]}>Couldn’t load {what}.</h1>
              <p className={styles["muted"]}>
                {detail ? `${detail} ` : ""}Nothing was lost.
              </p>
            </>
          )}
          <div className={styles["actions"]}>
            <Move onClick={onRetry}>Try again</Move>
            {exits ? (
              <>
                <Link href="/app/team" className={styles["quiet"]}>
                  Team
                </Link>
                <Link href="/app/settings" className={styles["quiet"]}>
                  Settings
                </Link>
              </>
            ) : null}
          </div>
        </>
      ) : (
        <>
          <h1 className={styles["statement"]}>
            You manage a page, but have no profile of your own.
          </h1>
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
  const say = useSay();
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const writing = question.onYes?.kind === "reply";
  const root = useRef<HTMLDivElement>(null);
  // The answer is what it was opened to give: typing starts in the field, or
  // the move is under the keyboard, so no key falls through to the page.
  useEffect(() => {
    root.current
      ?.querySelector<HTMLElement>("textarea, button:not(:disabled)")
      ?.focus();
  }, []);
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );

  // An answer can't be taken back once it is made (the exchange closes), so
  // it goes at once and says so plainly; the field is the step before it.
  async function answer(choice: Answer) {
    setFailed(false);
    setBusy(true);
    try {
      await onAnswer(question, choice, reply.trim());
      say({
        text:
          choice === "decline"
            ? "Declined. This can’t be taken back."
            : writing
              ? "Answer sent. It can’t be taken back."
              : `${question.yes}.`,
      });
      if (alive.current) {
        setReply("");
      }
    } catch {
      setFailed(true);
      say({ text: "Couldn’t send your answer. It’s still here." });
    } finally {
      if (alive.current) {
        setBusy(false);
      }
    }
  }

  return (
    <div className={styles["block"]} ref={root}>
      {writing ? (
        <label className={styles["well"]}>
          <span className={styles["mono"]}>
            your answer · they see only this
          </span>
          <textarea
            rows={2}
            maxLength={2000}
            readOnly={busy}
            value={reply}
            onChange={(event) => setReply(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                (event.metaKey || event.ctrlKey) &&
                reply.trim() &&
                !busy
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
          disabled={(writing && !reply.trim()) || busy}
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
          {failed ? "Couldn’t send your answer. Try again." : question.context}
        </span>
      </div>
    </div>
  );
}

/** A question that waits on you, opened in place under its row. */
export function AnswerPanel({
  question,
  text,
  onAnswer,
  onClose,
}: {
  question: PendingQuestion;
  /** The question in words. */
  text: string;
  onAnswer: ProfileActions["answer"];
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useReturnFocus(panel);
  return (
    <m.div
      ref={panel}
      className={styles["panel"]}
      role="dialog"
      aria-label="Answer"
      {...FLOAT}
    >
      <p className={styles["statement"]}>{text}</p>
      <Reply
        key={question.id}
        question={question}
        onAnswer={async (asked, answer, note) => {
          await onAnswer(asked, answer, note);
          onClose();
        }}
      />
    </m.div>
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
  const [copied, setCopied] = useState(false);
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
            .catch(() => say({ text: "Couldn’t save your answer. Try again." }))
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
  return (
    <span className={styles["actions"]} style={{ gap: 4, flex: "none" }}>
      <button
        type="button"
        className={styles["quiet"]}
        data-size="small"
        onClick={() => {
          void actions.link(exchangeId).then(
            (url) => {
              void navigator.clipboard.writeText(url).then(
                () => {
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 2000);
                  say({ text: "Their link is copied" });
                },
                () => say({ text: "Couldn’t copy the link. Try again." }),
              );
            },
            () => say({ text: "Couldn’t make the link. Try again." }),
          );
        }}
      >
        <Icon name={copied ? "check" : "link"} size={14} />
        {copied ? "Copied" : "Copy their link"}
      </button>
      {line.takeBack ? (
        // Taking a link back can't be undone, so it is asked twice.
        <ConfirmButton
          label="Take back"
          confirm="Take back the link"
          keep="Keep it"
          busy={busy}
          onConfirm={() => {
            setBusy(true);
            void actions
              .takeBack(exchangeId)
              .then(
                () => say({ text: "Link closed. They can no longer open it." }),
                () => say({ text: "Couldn’t take it back. Try again." }),
              )
              .finally(() => setBusy(false));
          }}
        />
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
                {[line.detail, line.note].filter(Boolean).join(" · ")}
              </span>
            </span>
          </span>
          <LineMove line={line} actions={actions} />
        </li>
      ))}
    </ul>
  );
}
