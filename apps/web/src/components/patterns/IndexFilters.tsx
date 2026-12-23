"use client";

import {
  type MouseEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";

import board from "./IndexBoard.module.css";
import styles from "./IndexPage.module.css";

import { Link } from "@/components/common/Link";
import {
  announceCount,
  type CountFigures,
} from "@/components/ui/RollingNumber";

/** The one filter chip's class, for a list that keeps its chips in its own
 * state (Organizations, Funding): the same chip as every Index list. */
export const filterChipClass = styles["chip"] ?? "";

/** The one line those chips stand on: it scrolls sideways, never wraps. Set
 * `data-end` on its parent when a control stands after it. */
export const filterStripClass = styles["strip"] ?? "";

/** One filter chip in the toolbar: a link to the list narrowed to it. */
export interface IndexFilter {
  readonly href: string;
  readonly label: string;
  readonly count?: number | undefined;
  /**
   * The word rows carry in `data-tags` when they belong to this chip. With
   * it, pressing the chip narrows the rows already on the page at once,
   * before the narrowed list arrives from the server.
   */
  readonly tag?: string | undefined;
  /**
   * The page's other counts as this chip's list would show them, keyed by
   * each `RollingCount`'s memory ("jobs-new-week"), so the whole bar moves
   * with the chip instead of only `count`.
   */
  readonly figures?: CountFigures | undefined;
}

/** A navigation that never lands is finished by the browser itself. */
const LAND_WITHIN_MS = 8000;

function visible(element: HTMLElement): boolean {
  return !element.hidden && element.getClientRects().length > 0;
}

/**
 * Hides the listings that don't carry `tag` and slides the ones that stay
 * into their new places, the way a list reorders in place rather than
 * reloading. With no tag (the "All" chip) nothing is hidden: the whole list
 * comes from the server.
 */
function narrowInPlace(root: Element, tag: string | undefined) {
  if (!tag) {
    return;
  }
  const listings = [...root.querySelectorAll<HTMLElement>("[data-tags]")];
  const still = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const before = new Map(
    still
      ? listings
          .filter(visible)
          .slice(0, 80)
          .map((element) => [element, element.getBoundingClientRect().top])
      : [],
  );
  for (const element of listings) {
    if (!element.dataset["tags"]?.split(" ").includes(tag)) {
      element.hidden = true;
    }
  }
  const style = window.getComputedStyle(document.documentElement);
  const duration = Number.parseFloat(style.getPropertyValue("--duration-snap"));
  const easing = style.getPropertyValue("--ease-out").trim() || "ease-out";
  for (const [element, top] of before) {
    if (!visible(element)) {
      continue;
    }
    const moved = top - element.getBoundingClientRect().top;
    if (Math.abs(moved) > 0.5 && Number.isFinite(duration)) {
      element.animate(
        [{ transform: `translateY(${moved}px)` }, { transform: "none" }],
        { duration, easing },
      );
    }
  }
}

/**
 * The chips above an Index list. A chip answers the moment it is pressed:
 * it shows as picked, the page's count rolls to its number and the rows
 * that don't belong step out, while the narrowed list loads behind it. The
 * page itself holds still (no route fade): only the list changes.
 *
 * Chips never prefetch. A chip's list is a different cached page behind the
 * same address (`/jobs?show=remote` is served by `/jobs/show/remote`), and
 * Next's prefetch assumes a query never changes the page, so it asked for
 * a piece of `/jobs` that the server, rightly, didn't have.
 */
export function IndexFilters({
  filters,
  label,
  current,
  end = null,
  look = "toolbar",
}: {
  filters: readonly IndexFilter[];
  label: string;
  current: string | undefined;
  /** One control at the row's end, such as Save this search. */
  end?: ReactNode;
  /**
   * `bar`: the canvas's chips in the page bar (12/17), one hairline group
   * beside the title ("All 3,846 | Full-time 1,721"), the one on tinted.
   */
  look?: "toolbar" | "bar";
}) {
  const [picked, setPicked] = useState<string | undefined>(current);
  const nav = useRef<HTMLElement>(null);
  const landing = useRef<number | undefined>(undefined);

  // The server's answer is the truth once it lands.
  useEffect(() => {
    setPicked(current);
    window.clearTimeout(landing.current);
  }, [current]);
  useEffect(() => () => window.clearTimeout(landing.current), []);

  const press = (event: MouseEvent, filter: IndexFilter) => {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    if (filter.href === picked) {
      return;
    }
    // The link itself navigates; this only answers before it lands.
    setPicked(filter.href);
    if (filter.count !== undefined) {
      announceCount(filter.count, filter.figures);
    }
    const root = nav.current?.closest("[data-layout=index]");
    if (root) {
      narrowInPlace(root, filter.tag);
    }
    window.clearTimeout(landing.current);
    landing.current = window.setTimeout(() => {
      window.location.assign(filter.href);
    }, LAND_WITHIN_MS);
  };

  return (
    <nav
      ref={nav}
      aria-label={label}
      className={look === "bar" ? board["segment"] : styles["toolbar"]}
      data-end={end ? "" : undefined}
    >
      <ul className={look === "bar" ? undefined : styles["strip"]}>
        {filters.map((filter) => (
          <li key={filter.href}>
            <Link
              href={filter.href}
              prefetch={false}
              scroll={false}
              transitionTypes={["list-filter"]}
              className={look === "bar" ? board["segmentItem"] : styles["chip"]}
              aria-current={filter.href === picked ? "page" : undefined}
              onClick={(event) => press(event, filter)}
            >
              {filter.label}
              {/* A space for screen readers ("Free 12"); flex drops it. */}
              {filter.count === undefined ? null : (
                <>
                  {" "}
                  <span>{filter.count.toLocaleString("en-US")}</span>
                </>
              )}
            </Link>
          </li>
        ))}
      </ul>
      {end}
    </nav>
  );
}
