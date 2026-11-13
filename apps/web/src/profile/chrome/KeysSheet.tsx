"use client";

import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { useEffect, useRef, type KeyboardEvent } from "react";

import { Key } from "../parts";

import styles from "./Chrome.module.css";

const GROUPS: readonly {
  readonly title: string;
  readonly lines: readonly (readonly [string, readonly string[]])[];
}[] = [
  {
    title: "Anywhere",
    lines: [
      ["Find", ["⌘K"]],
      ["Views", ["1", "2", "3"]],
      ["Team", ["4"]],
      ["New project", ["n"]],
      ["Display", ["b"]],
    ],
  },
  {
    title: "In the list",
    lines: [
      ["Move", ["↑", "↓"]],
      ["Select", ["space"]],
      ["Open", ["↵"]],
      ["Share", ["s"]],
    ],
  },
  {
    title: "With a selection",
    lines: [
      ["Copy link", ["c"]],
      ["Send", ["p"]],
      ["Share with team", ["↵"]],
      ["Make private", ["x"]],
      ["Clear", ["esc"]],
    ],
  },
];

/**
 * Every key, in one place, so nothing on the page has to carry a hint. "?"
 * opens it from anywhere; Escape or a click outside closes it.
 */
export function KeysSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const still = useReducedMotion();
  const wrap = useRef<HTMLSpanElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) {
      sheet.current?.focus();
    }
  }, [open]);
  useEffect(() => {
    if (!open) {
      return undefined;
    }
    function onPointer(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !wrap.current?.contains(event.target)
      ) {
        onOpenChange(false);
      }
    }
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open, onOpenChange]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" || event.key === "?") {
      event.nativeEvent.stopPropagation();
      event.preventDefault();
      onOpenChange(false);
      trigger.current?.focus();
    }
  }

  return (
    <span className={styles["keys"]} ref={wrap}>
      <button
        ref={trigger}
        type="button"
        className={styles["keysTrigger"]}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-keyshortcuts="?"
        onClick={() => onOpenChange(!open)}
      >
        Keys
        <Key>?</Key>
      </button>
      <AnimatePresence>
        {open ? (
          <m.div
            key="sheet"
            ref={sheet}
            role="dialog"
            aria-label="Keyboard shortcuts"
            tabIndex={-1}
            className={styles["sheet"]}
            onKeyDown={onKeyDown}
            initial={still ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ type: "spring", duration: 0.25, bounce: 0 }}
          >
            {GROUPS.map((group) => (
              <dl key={group.title} className={styles["sheetGroup"]}>
                <dt>{group.title}</dt>
                {group.lines.map(([label, keys]) => (
                  <dd key={label} className={styles["sheetLine"]}>
                    <span>{label}</span>
                    <span className={styles["sheetKeys"]}>
                      {keys.map((one) => (
                        <Key key={one}>{one}</Key>
                      ))}
                    </span>
                  </dd>
                ))}
              </dl>
            ))}
          </m.div>
        ) : null}
      </AnimatePresence>
    </span>
  );
}
