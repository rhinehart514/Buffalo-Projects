"use client";

// One tab stop per row. A table of rows has five controls in each; Tab walks
// the rows instead (arrows move between them), and a row's own controls join
// the order only while the row has focus or something of it is open.

import {
  useCallback,
  useEffect,
  useState,
  type FocusEvent,
  type RefObject,
} from "react";

const CONTROLS = "a[href], button, input, select, textarea, [tabindex]";
const ORIGINAL = "data-roving";

/**
 * Takes a row's controls out of the tab order unless `live`, and puts them
 * back as they were when it is. A control inside an open panel keeps its own
 * order: the panel manages its focus.
 */
function setStops(row: HTMLElement, live: boolean) {
  for (const node of row.querySelectorAll<HTMLElement>(CONTROLS)) {
    if (node.closest("[role=dialog], [role=menu], [role=toolbar]")) {
      continue;
    }
    const was = node.getAttribute(ORIGINAL);
    if (live && was !== null) {
      if (was === "") {
        node.removeAttribute("tabindex");
      } else {
        node.setAttribute("tabindex", was);
      }
      node.removeAttribute(ORIGINAL);
    } else if (!live && was === null) {
      const own = node.getAttribute("tabindex");
      if (own === "-1") {
        continue;
      }
      node.setAttribute(ORIGINAL, own ?? "");
      node.setAttribute("tabindex", "-1");
    }
  }
}

/**
 * Roving focus for a row: the row itself is the one stop (its caller gives it
 * `tabIndex`), and its controls are reachable by Tab once focus is in it or
 * `open` says one of them has something open.
 */
export function useRovingStops(
  row: RefObject<HTMLElement | null>,
  open: boolean,
): {
  readonly onFocus: (event: FocusEvent<HTMLElement>) => void;
  readonly onBlur: (event: FocusEvent<HTMLElement>) => void;
} {
  const [within, setWithin] = useState(false);
  const live = within || open;
  // Every render: a row that has drawn something new has new controls.
  useEffect(() => {
    if (row.current) {
      setStops(row.current, live);
    }
  });
  const onFocus = useCallback(() => setWithin(true), []);
  const onBlur = useCallback((event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setWithin(false);
    }
  }, []);
  return { onFocus, onBlur };
}
