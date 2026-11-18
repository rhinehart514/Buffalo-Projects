"use client";

// A small menu for the page's chrome: Display on Projects, More on the
// selection. It opens over the page, never pushes it, takes focus on the
// current row, walks with the arrow keys and gives it back on Escape. Keys sit
// in its rows, where they are read at the moment they are useful.

import { AnimatePresence, m, useReducedMotion } from "motion/react";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";

import styles from "./Chrome.module.css";

import { Icon } from "@/components/ui/Icon";
import { Key } from "@/components/ui/Key";

export interface MenuRow {
  readonly id: string;
  readonly label: string;
  /** The key that does this from the page. */
  readonly hint?: string;
  /** Why it can't be done now, or what it does. */
  readonly note?: string;
  /** Set on a choice: the current one is checked. */
  readonly checked?: boolean;
  readonly disabled?: boolean;
  readonly onSelect: () => void;
}

export interface TriggerProps {
  readonly ref: Ref<HTMLButtonElement>;
  readonly open: boolean;
  readonly menuId: string;
  readonly toggle: () => void;
}

export function ChromeMenu({
  label,
  heading,
  rows,
  placement,
  align = "end",
  trigger,
}: {
  /** What the menu is called, for assistive tech. */
  label: string;
  /** A line above the rows: its name, and the key that cycles it. */
  heading?: { readonly label: string; readonly hint?: string };
  rows: readonly MenuRow[];
  placement: "below" | "above";
  align?: "start" | "end";
  trigger: (props: TriggerProps) => ReactNode;
}) {
  const id = useId();
  const still = useReducedMotion();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const close = useCallback((returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) {
      button.current?.focus();
    }
  }, []);

  // Focus goes to the current row (or the first one that can be used).
  useEffect(() => {
    if (!open) {
      return;
    }
    const items = [
      ...(list.current?.querySelectorAll<HTMLElement>("[role^=menuitem]") ??
        []),
    ];
    (
      items.find((item) => item.getAttribute("aria-checked") === "true") ??
      items.find((item) => item.getAttribute("aria-disabled") !== "true") ??
      items[0]
    )?.focus();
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
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const items = [
      ...event.currentTarget.querySelectorAll<HTMLElement>("[role^=menuitem]"),
    ];
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (event.key === "Escape") {
      // The screen's own Escape would also drop the selection.
      event.nativeEvent.stopPropagation();
      event.preventDefault();
      close(true);
    } else if (event.key === "Tab") {
      close(false);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      items[(at + step + items.length) % items.length]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      items[items.length - 1]?.focus();
    }
  }

  const rise = placement === "above" ? 6 : -6;
  return (
    <span className={styles["menuWrap"]} ref={wrap}>
      {trigger({
        ref: button,
        open,
        menuId: id,
        toggle: () => setOpen((now) => !now),
      })}
      <AnimatePresence>
        {open ? (
          <m.div
            key="menu"
            id={id}
            ref={list}
            role="menu"
            aria-label={label}
            className={styles["menu"]}
            data-placement={placement}
            data-align={align}
            onKeyDown={onKeyDown}
            initial={still ? { opacity: 0 } : { opacity: 0, y: rise }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ type: "spring", duration: 0.25, bounce: 0 }}
          >
            {heading ? (
              <div className={styles["menuHeading"]}>
                <span>{heading.label}</span>
                {heading.hint ? <Key>{heading.hint}</Key> : null}
              </div>
            ) : null}
            {rows.map((row) => (
              <button
                key={row.id}
                type="button"
                role={row.checked === undefined ? "menuitem" : "menuitemradio"}
                aria-checked={row.checked}
                aria-disabled={row.disabled ? true : undefined}
                className={styles["menuRow"]}
                onClick={() => {
                  if (row.disabled) {
                    return;
                  }
                  close(true);
                  row.onSelect();
                }}
              >
                {row.checked === undefined ? null : (
                  <span className={styles["menuCheck"]} aria-hidden>
                    {row.checked ? <Icon name="check" size={14} /> : null}
                  </span>
                )}
                <span className={styles["menuText"]}>
                  <span>{row.label}</span>
                  {row.note ? (
                    <span className={styles["menuNote"]}>{row.note}</span>
                  ) : null}
                </span>
                {row.hint ? <Key>{row.hint}</Key> : null}
              </button>
            ))}
          </m.div>
        ) : null}
      </AnimatePresence>
    </span>
  );
}
