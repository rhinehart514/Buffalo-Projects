"use client";

import { useEffect, useRef } from "react";

import styles from "./Home.module.css";

import type { World } from "@/whole/sky/world";

/** Under this the rocket flies over the words; from it, beside them. */
const WIDE = 760;

/**
 * The night over home: the rocket, and every open job in Buffalo as one dot,
 * a building for each employer. It is drawn once the page is idle and stops
 * while nobody can see it; the words and lists never wait for it.
 */
export function HomeSky({
  buildings,
}: {
  /** Open jobs at each employer. */
  buildings: readonly number[];
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current;
    const box = el?.parentElement;
    if (!el || !box) {
      return;
    }
    let world: World | null = null;
    let gone = false;
    let first = 0;
    const groups = buildings.map((jobs, index) => {
      const ids = Array.from({ length: jobs }, (_, at) => first + at);
      first += jobs;
      return { key: String(index), ids };
    });
    const place = () => {
      const w = box.clientWidth;
      const h = box.clientHeight;
      const wide = w >= WIDE;
      world?.size(w, h);
      world?.set({
        body: { id: "rocket", parts: [] },
        rect: wide
          ? { x: w * 0.54, y: h * 0.05, w: w * 0.42, h: h * 0.66 }
          : { x: w * 0.2, y: h * 0.04, w: w * 0.6, h: h * 0.32 },
        city: { kind: "job", groups, id: `home|${w}x${h}` },
        lift: wide ? 0.62 : 0.34,
        ground: h - 24,
        dim: 0.9,
        cx: w / 2,
      });
    };
    const seen = new IntersectionObserver(([entry]) =>
      world?.rest(!entry?.isIntersecting),
    );
    const sized = new ResizeObserver(place);
    const draw = () =>
      void import("@/whole/sky/world").then(({ World: Sky }) => {
        if (gone) {
          return;
        }
        world = new Sky(
          el,
          { job: first, event: 0, program: 0, place: 0 },
          () => false,
        );
        place();
        sized.observe(box);
        seen.observe(el);
        el.dataset["drawn"] = "";
      });
    const idle =
      typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback(draw, { timeout: 1500 })
        : window.setTimeout(draw, 300);
    return () => {
      gone = true;
      if (typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idle);
      } else {
        clearTimeout(idle);
      }
      seen.disconnect();
      sized.disconnect();
      world?.stop();
    };
  }, [buildings]);
  return <canvas ref={canvas} className={styles["sky"]} aria-hidden="true" />;
}
