"use client";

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
import type { PersonRef } from "./tableModel";
import { showView } from "./view";

import { SayCapsule } from "@/components/patterns/Say/SayCapsule";
import { Icon } from "@/components/ui/Icon";

// The shell every profile screen sits in: the dock, the say capsule and the
// keys that move between places.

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
      <main id="fi-main" tabIndex={-1}>
        {children}
      </main>
      <SayCapsule
        holderClassName={styles["sayHolder"]}
        capsuleClassName={styles["capsule"]}
        undoKeyAllowed={shortcutAllowed}
        fallbackFocusId="fi-main"
      />
    </div>
  );
}
