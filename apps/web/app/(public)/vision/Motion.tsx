"use client";

import { useEffect, useRef, useState } from "react";

import styles from "./BuildSeason.module.css";
import { RocketMark } from "./RocketMark";

import { Link } from "@/components/common/Link";
import { SplitFlap } from "@/components/public/cohort/SplitFlap";
import { cn } from "@/lib/utils";

/* The page's scroll motion. Scrubbed effects (the hero sinking, the pile
   drifting, the card turning over) are CSS scroll timelines in the module;
   this file holds the parts that need to know when something arrives. */

/**
 * Marks the page as motion-ready, then reveals each `[data-reveal]` element
 * once, the first time it scrolls into view. Without this running, nothing
 * is hidden, so the page reads fine before hydration and without script.
 */
export function ScrollReveal() {
  useEffect(() => {
    const page = document.querySelector<HTMLElement>("[data-bs-page]");
    if (!page) {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            (entry.target as HTMLElement).dataset["in"] = "";
            observer.unobserve(entry.target);
          }
        }
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    page
      .querySelectorAll("[data-reveal]")
      .forEach((element) => observer.observe(element));
    page.dataset["motion"] = "";
    return () => observer.disconnect();
  }, []);
  return null;
}

/** Split-flap tiles that stay blank until they are on screen, then flip in. */
export function FlapsOnView({
  text,
  className,
  wrapClassName,
}: {
  text: string;
  className?: string;
  wrapClassName?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setShown(true);
          observer.disconnect();
        }
      },
      { threshold: 0.6 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <span ref={ref} className={cn(styles["flapsWrap"], wrapClassName)}>
      <SplitFlap text={text} blank={!shown} className={className} />
    </span>
  );
}

/**
 * The only navigation on the page: the rocket, floating. It slips away while
 * you read down and comes back the moment you scroll up or tab to it.
 */
export function Dock() {
  const [away, setAway] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    let queued = false;
    const onScroll = () => {
      if (queued) {
        return;
      }
      queued = true;
      window.requestAnimationFrame(() => {
        queued = false;
        const y = window.scrollY;
        if (Math.abs(y - last) < 8) {
          return;
        }
        setAway(y > last && y > 240);
        last = y;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <nav
      aria-label="Buffalo Projects"
      className={styles["dock"]}
      data-away={away || undefined}
    >
      <Link
        href="/"
        aria-label="Buffalo Projects home"
        className={styles["dockLink"]}
      >
        <RocketMark className={styles["dockMark"]} />
      </Link>
    </nav>
  );
}
