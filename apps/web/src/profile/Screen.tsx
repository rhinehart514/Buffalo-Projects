"use client";

import { AnimatePresence, m } from "motion/react";
import { usePathname } from "next/navigation";
import { Link, useTransitionRouter } from "next-view-transitions";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type AnimationEvent,
  type CSSProperties,
  type ReactNode,
} from "react";

import { DOCK_ITEMS, keyTarget } from "./dock/contract";
import { Dock, DOCK_WIDTH } from "./dock/Dock";
import { NowLine } from "./dock/NowLine";
import type { NowLine as NowLineModel } from "./dock/nowModel";
import styles from "./Instrument.module.css";
import { shortcutAllowed } from "./keys";
import {
  FLOAT,
  Icon,
  Key,
  SAID_FOR_MS,
  SayContext,
  UNDO_FOR_MS,
  type Said,
} from "./parts";
import type { PersonRef } from "./tableModel";
import { showView } from "./view";

// The shell every profile screen sits in: the dock, the say capsule and the
// keys that move between places. Apart from parts.tsx so the dock, which uses
// parts' faces and keys, never imports its own container.

/** The field every profile screen sits on, with the one bar across its top. */
export function Screen({
  you,
  crumb,
  now,
  children,
}: {
  /** The signed-in person, for their face in the bar. */
  you?: PersonRef | undefined;
  /** Set on a screen one level in: the bar shows where you are instead of the nav. */
  crumb?: string | undefined;
  /** The one live line at the dock's foot. */
  now?: NowLineModel | null | undefined;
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
    (long: boolean) => {
      hold();
      timer.current = window.setTimeout(
        () => setSaid(null),
        long ? UNDO_FOR_MS : SAID_FOR_MS,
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
      release(Boolean(next.undo ?? next.keep));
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
      <NowLine now={now} />
      {crumb ? (
        <nav className={styles["bar"]} aria-label="Breadcrumb">
          <span className={styles["crumb"]}>
            <Link href="/app?view=projects">Projects</Link>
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
              data-said=""
              style={
                {
                  "--said-for": `${said.undo || said.keep ? UNDO_FOR_MS : SAID_FOR_MS}ms`,
                } as CSSProperties
              }
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={FLOAT.exit}
              transition={FLOAT.transition}
              onPointerEnter={hold}
              onPointerLeave={() => release(Boolean(said.undo ?? said.keep))}
              onFocus={hold}
              onBlur={() => release(Boolean(said.undo ?? said.keep))}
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
              {said.keep ? (
                <button type="button" onClick={() => setSaid(null)}>
                  Dismiss
                </button>
              ) : null}
            </m.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}
