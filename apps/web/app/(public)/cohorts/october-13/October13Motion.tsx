"use client";

import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { useEffect } from "react";

/**
 * Page motion: Lenis smooth scrolling, plus time-based reveals. Elements
 * marked `data-reveal` or `data-moment` get `data-shown` once they scroll
 * into view and the CSS plays their motion. Until this runs, nothing is
 * hidden, so the page reads fine without JavaScript. A lower `lerp` makes
 * the scroll glide more slowly.
 */
export function October13Motion({
  rootId,
  lerp,
}: {
  rootId: string;
  lerp?: number;
}) {
  useEffect(() => {
    const root = document.getElementById(rootId);
    if (!root) {
      return;
    }
    const reveals = root.querySelectorAll<HTMLElement>(
      "[data-reveal], [data-moment]",
    );
    if (!("IntersectionObserver" in window)) {
      return;
    }

    const reduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const lenis = reduced
      ? null
      : new Lenis({
          autoRaf: true,
          ...(lerp ? { lerp } : {}),
          // Glide to in-page links (e.g. "Learn more"), clearing the fixed nav.
          anchors: { offset: -72 },
        });

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            (entry.target as HTMLElement).dataset["shown"] = "";
            observer.unobserve(entry.target);
          }
        }
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    root.dataset["motion"] = "on";
    reveals.forEach((element) => observer.observe(element));

    return () => {
      observer.disconnect();
      lenis?.destroy();
      delete root.dataset["motion"];
    };
  }, [rootId, lerp]);

  return null;
}
