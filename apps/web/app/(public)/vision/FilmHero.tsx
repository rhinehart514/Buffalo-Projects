"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";

import {
  FILM_DONE_SECONDS,
  FILM_LOOP_SECONDS,
  FilmBackground,
} from "./Backgrounds";
import styles from "./BuildSeason.module.css";
import { RocketMark } from "./RocketMark";

/* The film's end card, drawn as HTML so the words are as sharp as the rest of
   the page. It keeps the shader's layout: a 2048 x 1024 grid centred on the
   film, its lines rising in top to bottom from 12.7 s, then each tile of the
   live job count flipping over. Every frame of the film sets the styles below directly. */

const GRID_WIDTH = 2048;
const GRID_HEIGHT = 1024;
const SHOW_FROM = 12.5;
const SHOW_UNTIL = 16.6;
const TILE_TOP = 420;

/** Each line: its top on the grid (sets when it rises) and its font size. */
const LINES = {
  kicker: { top: 96, size: 34 },
  headline: { top: 160, size: 108 },
  opens: { top: 362, size: 30 },
  url: { top: 680, size: 46 },
  detail: { top: 748, size: 32 },
  lockup: { top: 862, size: 38 },
} as const;
type LineName = keyof typeof LINES;

function ease(from: number, to: number, t: number) {
  const x = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

function fract(value: number) {
  return value - Math.floor(value);
}

/** The shader's hash(vec2(i, 3.0), 40.0), so the tiles flip in the same order. */
function tileJitter(index: number) {
  let x = fract(index * 123.34 + 40 * 17.17);
  let y = fract(3 * 456.21 + 40 * 17.17);
  const dot = x * (x + 45.32) + y * (y + 45.32);
  x += dot;
  y += dot;
  return fract(x * y);
}

function rise(top: number, t: number) {
  const start = 12.7 + 0.9 * (top / GRID_HEIGHT);
  return ease(start, start + 0.6, t);
}

/** `?t=14` holds the film on that second, for checking and for stills. */
function useHeldMoment() {
  const [held, setHeld] = useState<number | null>(null);
  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get("t");
    const seconds = value === null ? Number.NaN : Number(value);
    if (Number.isFinite(seconds) && seconds >= 0) {
      setHeld(seconds);
    }
  }, []);
  return held;
}

const GLIDE_MS = 1600;
const INTERRUPTS = ["wheel", "touchstart", "keydown", "pointerdown"] as const;

/** Eases the page down to `top`; any wheel, touch, key or click takes over. */
function glideTo(top: number) {
  const from = window.scrollY;
  const start = performance.now();
  let stopped = false;
  const stop = () => {
    stopped = true;
  };
  INTERRUPTS.forEach((type) =>
    window.addEventListener(type, stop, { passive: true, once: true }),
  );
  const step = (now: number) => {
    if (stopped) {
      return;
    }
    const progress = ease(0, GLIDE_MS, now - start);
    window.scrollTo({
      top: from + (top - from) * progress,
      behavior: "instant",
    });
    if (progress < 1) {
      window.requestAnimationFrame(step);
    } else {
      INTERRUPTS.forEach((type) => window.removeEventListener(type, stop));
    }
  };
  window.requestAnimationFrame(step);
}

/**
 * When the first play ends, carry a visitor who is still watching down to
 * the next section. Anyone who has scrolled, typed, touched or clicked is
 * left where they are; so is anyone holding a frame with `?t=`.
 */
function useCarryOn(holdAt: number | null) {
  const state = useRef({ armed: true, touched: false });
  useEffect(() => {
    const touched = () => {
      state.current.touched = true;
    };
    INTERRUPTS.forEach((type) =>
      window.addEventListener(type, touched, { passive: true, once: true }),
    );
    return () =>
      INTERRUPTS.forEach((type) => window.removeEventListener(type, touched));
  }, []);

  return (seconds: number, film: HTMLElement | null) => {
    const current = state.current;
    if (!current.armed || holdAt !== null || seconds < FILM_DONE_SECONDS) {
      return;
    }
    current.armed = false;
    const next = film?.closest("section")?.nextElementSibling;
    if (current.touched || window.scrollY > 40 || !next) {
      return;
    }
    glideTo(next.getBoundingClientRect().top + window.scrollY);
  };
}

export function FilmHero({ openJobs }: { openJobs: string }) {
  const holdAt = useHeldMoment();
  const carryOn = useCarryOn(holdAt);
  const cardRef = useRef<HTMLDivElement>(null);
  const lineRefs = useRef(new Map<LineName, HTMLElement>());
  const tileRefs = useRef<(HTMLSpanElement | null)[]>([]);

  const update = (seconds: number, width: number, height: number) => {
    const card = cardRef.current;
    if (!card) {
      return;
    }
    carryOn(seconds, card);
    const t = seconds % FILM_LOOP_SECONDS;
    if (t < SHOW_FROM || t > SHOW_UNTIL) {
      card.style.visibility = "hidden";
      return;
    }
    const cardWidth = Math.min(width * 0.86, height * 1.7);
    card.style.visibility = "visible";
    card.style.width = `${cardWidth}px`;
    card.style.height = `${cardWidth / 2}px`;
    card.style.setProperty("--u", `${cardWidth / GRID_WIDTH}px`);

    const fade = 1 - ease(16, 16.5, t);
    for (const [name, element] of lineRefs.current) {
      const shown = rise(LINES[name].top, t) * fade;
      element.style.opacity = String(shown);
      element.style.transform = `translateY(${(1 - shown) * 0.012 * (cardWidth / 2)}px)`;
    }

    const tilesShown = ease(
      12.7 + 0.9 * (TILE_TOP / GRID_HEIGHT),
      13.3 + 0.9 * (TILE_TOP / GRID_HEIGHT),
      t,
    );
    tileRefs.current.forEach((tile, index) => {
      if (!tile) {
        return;
      }
      const start = 13.3 + 0.09 * index + 0.06 * tileJitter(index);
      const flip = ease(start, start + 0.38, t);
      tile.style.opacity = String(tilesShown * fade);
      tile.style.setProperty("--flip", `${flip * 180}deg`);
    });
  };

  const line = (name: LineName) => ({
    ref: (element: HTMLElement | null) => {
      if (element) {
        lineRefs.current.set(name, element);
      } else {
        lineRefs.current.delete(name);
      }
    },
    style: {
      "--top": LINES[name].top,
      "--size": LINES[name].size,
    } as CSSProperties,
  });

  return (
    <>
      <FilmBackground onFrame={update} holdAt={holdAt} />
      <div ref={cardRef} aria-hidden className={styles["endCard"]}>
        <p className={styles["endKicker"]} {...line("kicker")}>
          BUFFALO PROJECTS · VISION
        </p>
        <p className={styles["endHeadline"]} {...line("headline")}>
          Buffalo&rsquo;s work, in the open.
        </p>
        <p className={styles["endOpens"]} {...line("opens")}>
          OPEN RIGHT NOW
        </p>
        <div className={styles["endTiles"]}>
          {[...openJobs].map((char, index) =>
            char === " " ? (
              <span key={index} className={styles["endGap"]} />
            ) : (
              <span
                key={index}
                ref={(element) => {
                  tileRefs.current[index] = element;
                }}
                className={styles["endTile"]}
              >
                <span className={styles["endTileBlank"]} />
                <span className={styles["endTileChar"]}>{char}</span>
              </span>
            ),
          )}
        </div>
        <p className={styles["endUrl"]} {...line("url")}>
          buffaloprojects.com/vision
        </p>
        <p className={styles["endDetail"]} {...line("detail")}>
          Every job, a monthly report, and a home for what you’re building.
        </p>
        <p className={styles["endLockup"]} {...line("lockup")}>
          <RocketMark className={styles["endRocket"]} />
          Buffalo Projects
        </p>
      </div>
    </>
  );
}
