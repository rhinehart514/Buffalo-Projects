"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";

import styles from "./Instrument.module.css";

/** The list's width when nobody has moved it, and how far it may go. */
export const LIST_WIDTH = { initial: 288, min: 232, max: 480 } as const;

const STORE = "bp.workspace.list";
const STEP = 16;

export function clampListWidth(width: number): number {
  return Math.round(Math.min(LIST_WIDTH.max, Math.max(LIST_WIDTH.min, width)));
}

function storedWidth(): number {
  try {
    const raw = Number(window.localStorage.getItem(STORE));
    return raw > 0 ? clampListWidth(raw) : LIST_WIDTH.initial;
  } catch {
    return LIST_WIDTH.initial;
  }
}

function storeWidth(width: number) {
  try {
    window.localStorage.setItem(STORE, String(width));
  } catch {
    // Private windows refuse storage; the width just lasts this visit.
  }
}

/**
 * The edge between the Projects list and the open project. Drag it, or
 * focus it and use the arrow keys (Home and End for the limits); a double
 * click puts it back. The width is this browser's own and is remembered.
 */
export function WorkspaceDivider() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number>(LIST_WIDTH.initial);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; width: number } | null>(null);

  const apply = useCallback((next: number, keep = true) => {
    const clamped = clampListWidth(next);
    setWidth(clamped);
    ref.current?.parentElement?.style.setProperty(
      "--workspace-list",
      `${clamped}px`,
    );
    if (keep) {
      storeWidth(clamped);
    }
  }, []);

  useEffect(() => {
    apply(storedWidth(), false);
  }, [apply]);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) {
      return;
    }
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    start.current = { x: event.clientX, width };
    setDragging(true);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (start.current) {
      apply(start.current.width + event.clientX - start.current.x, false);
    }
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!start.current) {
      return;
    }
    event.currentTarget.releasePointerCapture(event.pointerId);
    start.current = null;
    setDragging(false);
    storeWidth(width);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = {
      ArrowLeft: width - STEP,
      ArrowRight: width + STEP,
      Home: LIST_WIDTH.min,
      End: LIST_WIDTH.max,
    }[event.key];
    if (next !== undefined) {
      event.preventDefault();
      apply(next);
    }
  };

  // A focusable separator with a value is ARIA's window splitter, an
  // interactive widget; jsx-a11y still files every separator as static.
  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      ref={ref}
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize the projects list"
      aria-valuemin={LIST_WIDTH.min}
      aria-valuemax={LIST_WIDTH.max}
      aria-valuenow={width}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      className={styles["workspaceDivider"]}
      data-dragging={dragging ? "" : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={() => apply(LIST_WIDTH.initial)}
      onKeyDown={onKeyDown}
    />
  );
}
