"use client";

import { m, type HTMLMotionProps } from "motion/react";
import { useCallback, useRef, type RefObject } from "react";

import { useReturnFocus } from "./useReturnFocus";

type PanelProps = Omit<HTMLMotionProps<"div">, "role" | "ref"> & {
  /** `aside` for a panel that sits beside the list rather than under a row. */
  readonly as?: "div" | "aside";
  /**
   * Give focus back to what had it when the panel opened, once it closes.
   * Off for a panel that already decides where focus goes when it leaves.
   */
  readonly returnFocus?: boolean;
  /** The caller's handle on the panel, for focusing or measuring it. */
  readonly ref?: RefObject<HTMLElement | null>;
};

/**
 * A non-modal panel opened in place: under its row, beside a list, or hung
 * from a control. The page around it stays in reach, so nothing is trapped
 * and nothing is portalled; it renders where it is written. Give it an
 * accessible name (`aria-label` or `aria-labelledby`), and pass its arrival
 * and leaving as motion props (the profile's `FLOAT`, or its own).
 *
 * This is the one place a non-modal `role="dialog"` is written. A sheet over
 * the page is `Sheet`; a list of actions is `DropdownMenu`.
 */
export function Panel({
  as = "div",
  returnFocus = true,
  ref,
  ...props
}: PanelProps) {
  const node = useRef<HTMLElement | null>(null);
  const into = useCallback(
    (element: HTMLElement | null) => {
      node.current = element;
      if (ref) {
        ref.current = element;
      }
    },
    [ref],
  );
  useReturnFocus(returnFocus ? node : null);
  // SAFETY: both are block elements taking the same motion props; only the tag differs.
  const Element = as === "aside" ? (m.aside as typeof m.div) : m.div;
  return <Element ref={into} role="dialog" {...props} />;
}
