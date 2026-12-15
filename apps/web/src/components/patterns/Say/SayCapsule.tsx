"use client";

/**
 * SayCapsule - the host for Say's capsule look: the dark capsule at the foot
 * of a profile screen. It holds a message for SAID_FOR_MS, an undo or a
 * failure for UNDO_FOR_MS, and stays while it is pointed at or focused.
 * Undo (its button, or z) puts focus back where it was when the thing was
 * done. The capsule's material belongs to the screen that mounts it, which
 * passes its classes in.
 */

import { AnimatePresence, m } from "motion/react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";

import { hearCapsule, SAID_FOR_MS, UNDO_FOR_MS, type Said } from "./say";

import { FLOAT } from "@/components/motion/float";
import { Key } from "@/components/ui/Key";

export function SayCapsule({
  holderClassName,
  capsuleClassName,
  undoKeyAllowed,
  fallbackFocusId,
}: {
  holderClassName: string | undefined;
  capsuleClassName: string | undefined;
  /** Whether a press of z may undo now (not while typing, not in a menu). */
  undoKeyAllowed: (event: KeyboardEvent) => boolean;
  /** Where focus goes after Undo when what had it is gone. */
  fallbackFocusId: string;
}) {
  const [said, setSaid] = useState<
    (Said & { id: number; from: Element | null }) | null
  >(null);
  const timer = useRef<number | null>(null);
  // What is said now, so the timer can tell it its Undo window closed.
  const current = useRef<Said | null>(null);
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
        () => {
          current.current?.gone?.();
          current.current = null;
          setSaid(null);
        },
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
  useEffect(
    () =>
      hearCapsule((next) => {
        // Where focus was, so an Undo pressed in the capsule can go back there.
        const now = document.activeElement;
        const from = now && now !== document.body ? now : lastFocus.current;
        // A new message closes the last one's Undo window.
        if (current.current !== next) {
          current.current?.gone?.();
        }
        current.current = next;
        setSaid({ ...next, id: Date.now(), from });
        release(Boolean(next.undo ?? next.keep));
      }),
    [release],
  );
  // Callers pass undoKeyAllowed inline; a ref keeps the z listener from
  // re-subscribing on every parent render.
  const undoKeyAllowedRef = useRef(undoKeyAllowed);
  useEffect(() => {
    undoKeyAllowedRef.current = undoKeyAllowed;
  });
  const undo = said?.undo;
  useEffect(() => {
    if (!undo) {
      return undefined;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "z" && undoKeyAllowedRef.current(event)) {
        undo();
        current.current = null;
        setSaid(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo]);
  return (
    <div className={holderClassName} role="status" aria-live="polite">
      <AnimatePresence>
        {said ? (
          <m.div
            key={said.id}
            className={capsuleClassName}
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
            <span style={{ color: "var(--color-inverse)" }}>{said.text}</span>
            {said.undo ? (
              <button
                type="button"
                onClick={() => {
                  const back = said.from;
                  said.undo?.();
                  current.current = null;
                  setSaid(null);
                  if (
                    back instanceof HTMLElement &&
                    back !== document.body &&
                    back.isConnected
                  ) {
                    back.focus();
                  } else {
                    document.getElementById(fallbackFocusId)?.focus();
                  }
                }}
              >
                Undo
                <Key on="dark">z</Key>
              </button>
            ) : null}
            {said.keep ? (
              <button
                type="button"
                onClick={() => {
                  current.current?.gone?.();
                  current.current = null;
                  setSaid(null);
                }}
              >
                Dismiss
              </button>
            ) : null}
          </m.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
