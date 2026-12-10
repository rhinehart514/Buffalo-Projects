"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type AnimationEvent,
  type ReactNode,
} from "react";

import styles from "./Instrument.module.css";
import { shortcutAllowed } from "./keys";

import { SayCapsule } from "@/components/patterns/Say/SayCapsule";
import { PublicShell } from "@/components/public/PublicShell";

// The frame every profile screen sits in: the site's own sidebar (Your
// projects, Account at its foot) and the say capsule.

/** The field every profile screen sits on, inside the site's sidebar. */
export function Screen({ children }: { children: ReactNode }) {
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
    // The shell draws the skip link; it lands on this main.
    <PublicShell>
      <div
        className={styles["screen"]}
        data-instrument=""
        data-entered={entered ? "" : undefined}
        onAnimationStart={onAnimationStart}
      >
        <main id="main-content" tabIndex={-1}>
          {children}
        </main>
        <SayCapsule
          holderClassName={styles["sayHolder"]}
          capsuleClassName={styles["capsule"]}
          undoKeyAllowed={shortcutAllowed}
          fallbackFocusId="main-content"
        />
      </div>
    </PublicShell>
  );
}
