"use client";

import { AnimatePresence, useReducedMotion } from "motion/react";
import {
  useEffect,
  useRef,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react";

import { onSingleKeys, setSingleKeys, singleKeysOn } from "../keys";

import styles from "./Chrome.module.css";

import { Panel } from "@/components/patterns/Panel";
import { Key } from "@/components/ui/Key";

interface Line {
  readonly label: string;
  readonly keys: readonly string[];
  /** A bare key: it stops working when single-key shortcuts are off. */
  readonly bare?: boolean;
}

const GROUPS: readonly {
  readonly title: string;
  /** Only on Projects, where the list takes the arrows and a selection. */
  readonly list?: boolean;
  readonly lines: readonly Line[];
}[] = [
  {
    title: "Anywhere",
    lines: [
      { label: "Find", keys: ["/", "⌘K"] },
      { label: "Views", keys: ["1", "2", "3", "4"], bare: true },
      { label: "Team", keys: ["5"], bare: true },
      { label: "New project", keys: ["n"], bare: true },
      { label: "Display", keys: ["b"], bare: true },
      { label: "Close, or go back", keys: ["esc"] },
    ],
  },
  {
    title: "People and Jobs",
    lines: [{ label: "Move", keys: ["j", "k", "↑", "↓"] }],
  },
  {
    title: "On a project",
    lines: [
      { label: "Send to someone", keys: ["↵", "s"], bare: true },
      { label: "Copy link", keys: ["c"], bare: true },
    ],
  },
  {
    title: "In the list",
    list: true,
    lines: [
      { label: "Move", keys: ["↑", "↓"] },
      { label: "Select", keys: ["space"], bare: true },
      { label: "Open", keys: ["↵"], bare: true },
      { label: "Share", keys: ["s"], bare: true },
    ],
  },
  {
    title: "With a selection",
    list: true,
    lines: [
      { label: "Copy link", keys: ["c"], bare: true },
      { label: "Send", keys: ["p"], bare: true },
      { label: "Share with team", keys: ["↵"], bare: true },
      { label: "Make private", keys: ["x"], bare: true },
      { label: "Clear", keys: ["esc"] },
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
  list = true,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The screen has a list that takes the arrows and a selection. */
  list?: boolean;
}) {
  const single = useSyncExternalStore(onSingleKeys, singleKeysOn, () => true);
  const still = useReducedMotion();
  const wrap = useRef<HTMLSpanElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) {
      sheet.current?.focus({ preventScroll: true });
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
    // Escape closes it wherever focus has gone, and goes no further.
    function onEscape(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        onOpenChange(false);
        trigger.current?.focus({ preventScroll: true });
      }
    }
    // Tabbing on past the sheet closes it.
    function onFocusIn(event: FocusEvent) {
      if (
        event.target instanceof Node &&
        !wrap.current?.contains(event.target)
      ) {
        onOpenChange(false);
      }
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onEscape);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onEscape);
      document.removeEventListener("focusin", onFocusIn);
    };
  }, [open, onOpenChange]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "?") {
      event.nativeEvent.stopPropagation();
      event.preventDefault();
      onOpenChange(false);
      trigger.current?.focus({ preventScroll: true });
    } else if (
      event.key === "Tab" &&
      event.shiftKey &&
      event.target === sheet.current
    ) {
      // Back from the sheet is the button that opened it: close, don't leave it open behind.
      event.preventDefault();
      onOpenChange(false);
      trigger.current?.focus({ preventScroll: true });
    } else if (event.key === "Tab" && !event.shiftKey) {
      // Forward from the sheet's last control leaves it: close as focus goes on.
      const stops = sheet.current?.querySelectorAll<HTMLElement>("button");
      if (stops && event.target === stops[stops.length - 1]) {
        onOpenChange(false);
      }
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
          <Panel
            // It hands focus back to the trigger itself (above), so it opts out.
            returnFocus={false}
            key="sheet"
            ref={sheet}
            aria-label="Keyboard shortcuts"
            tabIndex={-1}
            className={styles["sheet"]}
            onKeyDown={onKeyDown}
            initial={still ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ type: "spring", duration: 0.25, bounce: 0 }}
          >
            {GROUPS.filter((group) => list || !group.list).map((group) => (
              <dl key={group.title} className={styles["sheetGroup"]}>
                <dt>{group.title}</dt>
                {group.lines
                  .filter((line) => single || !line.bare)
                  .map((line) => (
                    <dd key={line.label} className={styles["sheetLine"]}>
                      <span>{line.label}</span>
                      <span className={styles["sheetKeys"]}>
                        {line.keys.map((one) => (
                          <Key key={one}>{one}</Key>
                        ))}
                      </span>
                    </dd>
                  ))}
                {group.title === "Anywhere" ? (
                  <dd className={styles["sheetLine"]}>
                    <span id="single-keys-label">Single-key shortcuts</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={single}
                      aria-labelledby="single-keys-label"
                      className={styles["keysTrigger"]}
                      onClick={() => setSingleKeys(!single)}
                    >
                      {single ? "On" : "Off"}
                    </button>
                  </dd>
                ) : null}
              </dl>
            ))}
          </Panel>
        ) : null}
      </AnimatePresence>
    </span>
  );
}
