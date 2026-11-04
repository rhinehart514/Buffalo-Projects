"use client";

import { useEffect } from "react";

/**
 * Runs before paint on a full page load, so charts start undrawn instead of
 * flashing. If the motion script never boots (slow or failed JS),
 * the gate lifts itself and the page reads as a static article.
 */
export const MOTION_GATE = `(function(){var a=document.currentScript&&document.currentScript.parentElement;if(!a||!window.matchMedia||!window.matchMedia("(prefers-reduced-motion: no-preference)").matches)return;a.setAttribute("data-motion","");setTimeout(function(){if(!a.hasAttribute("data-motion-ready"))a.removeAttribute("data-motion")},3000)})();`;

/**
 * Scroll motion for the jobs report: chart bars draw when their figure enters
 * view, and the contents rail follows the reader. Pure enhancement; without
 * it every chart is already drawn.
 */
export function ReportMotion() {
  useEffect(() => {
    const article = document.querySelector<HTMLElement>("[data-report]");
    if (!article || !("IntersectionObserver" in window)) {
      return;
    }
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduced) {
      article.removeAttribute("data-motion");
      return;
    }
    article.setAttribute("data-motion", "");
    article.setAttribute("data-motion-ready", "");

    const reveal = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) {
            continue;
          }
          entry.target.setAttribute("data-inview", "");
          reveal.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.08 },
    );
    article
      .querySelectorAll<HTMLElement>("[data-reveal]")
      .forEach((element) => reveal.observe(element));

    const links = [
      ...article.querySelectorAll<HTMLAnchorElement>("[data-toc] a"),
    ];
    const byId = new Map(
      links.map((link) => [link.hash.slice(1), link] as const),
    );
    const spy = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) {
            continue;
          }
          const id = entry.target.querySelector("h2[id]")?.id;
          const active = id ? byId.get(id) : undefined;
          if (!active) {
            continue;
          }
          for (const link of links) {
            if (link === active) {
              link.setAttribute("aria-current", "true");
            } else {
              link.removeAttribute("aria-current");
            }
          }
        }
      },
      { rootMargin: "-35% 0px -60% 0px" },
    );
    for (const id of byId.keys()) {
      const section = document.getElementById(id)?.closest("section");
      if (section) {
        spy.observe(section);
      }
    }

    return () => {
      reveal.disconnect();
      spy.disconnect();
    };
  }, []);
  return null;
}
