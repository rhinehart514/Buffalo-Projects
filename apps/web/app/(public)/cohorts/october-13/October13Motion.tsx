"use client";

import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { useEffect } from "react";

/**
 * Page motion: Lenis smooth scrolling, plus time-based reveals. Elements
 * marked `data-reveal` get `data-shown` once they scroll into view and the
 * CSS plays their rise-in. Until this runs, nothing is hidden, so the page
 * reads fine without JavaScript.
 */
export function October13Motion({ rootId }: { rootId: string }) {
  useEffect(() => {
    const root = document.getElementById(rootId);
    if (!root) {
      return;
    }
    const reveals = root.querySelectorAll<HTMLElement>("[data-reveal]");
    if (!("IntersectionObserver" in window)) {
      return;
    }

    const reduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const lenis = reduced ? null : new Lenis({ autoRaf: true });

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
  }, [rootId]);

  return null;
}
