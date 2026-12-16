"use client";

/**
 * ComingSoon - the temporary home while the next Buffalo Projects is built.
 * Tiny rockets drift up the way the mark points; the ones near a pointer
 * launch. The proxy serves it for every page while COMING_SOON is on.
 */

import { useEffect, useRef } from "react";

import styles from "./ComingSoon.module.css";

import { BuffaloMark } from "@/components/ui/BuffaloMark";
import { FOUNDATIONS } from "@/tokens/foundations";

/** The brand rocket (public/brand/buffalo-projects-rocket.svg), body and three flames. */
const ROCKET_PATH =
  "M398 276 C377 296 358 320 359 340 C360 369 394 389 442 401 L425 439 C392 447 370 464 355 489 L331 538 L411 517 L408 536 L488 583 L507 569 L535 646 L569 516 L589 483 C620 501 650 518 679 514 C704 510 714 485 710 446 C697 468 687 479 672 477 C654 474 635 452 616 430 C626 391 635 350 636 309 C638 275 632 251 616 251 C580 252 526 282 472 351 L420 339 C384 331 383 305 398 276 Z M555 334 A38 38 0 1 0 555 410 A38 38 0 1 0 555 334 Z M400 566 C382 586 372 615 367 651 C386 638 401 615 414 581 C410 576 405 571 400 566 Z M428 582 C411 603 402 631 398 664 C417 648 431 622 441 588 C437 586 433 584 428 582 Z M458 586 C446 608 440 637 442 668 C459 650 470 620 473 591 C468 590 463 588 458 586 Z";
/** The rocket's centre and height in the path's own units. */
const ROCKET_CENTRE = { x: 522, y: 460 } as const;
const ROCKET_HEIGHT = 420;
/** The direction the mark points: up and to the right. */
const HEADING = { x: 0.46, y: -0.89 } as const;

type Rocket = {
  x: number;
  y: number;
  depth: number;
  size: number;
  speed: number;
  brand: boolean;
  boost: number;
};

function RocketSky() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) {
      return;
    }
    const shape = new Path2D(ROCKET_PATH);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    let width = 0;
    let height = 0;
    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
    };
    resize();
    window.addEventListener("resize", resize);

    const count = Math.round(Math.min(320, (width * height) / 6500));
    const rockets: Rocket[] = Array.from({ length: count }, () => {
      const depth = Math.random();
      return {
        x: Math.random(),
        y: Math.random(),
        depth,
        size: 5 + depth * 11,
        speed: 0.004 + depth * 0.012,
        brand: Math.random() < 0.08,
        boost: 0,
      };
    });

    let pointer: { x: number; y: number } | null = null;
    const onMove = (event: PointerEvent) => {
      pointer = { x: event.clientX, y: event.clientY };
    };
    const onLeave = () => {
      pointer = null;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerleave", onLeave);

    let last: number | null = null;
    let frame = 0;
    const draw = (now: number) => {
      const step = last === null ? 0 : Math.min(0.05, (now - last) / 1000);
      last = now;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      // Rockets fade out behind the words so the copy stays easy to read.
      const calmWidth = Math.min(width, 720) * 0.62;
      const calmHeight = height * 0.3;
      for (const rocket of rockets) {
        if (!still) {
          if (
            pointer &&
            Math.hypot(
              rocket.x * width - pointer.x,
              rocket.y * height - pointer.y,
            ) < 120
          ) {
            rocket.boost = Math.min(1, rocket.boost + step * 4);
          }
          rocket.boost = Math.max(0, rocket.boost - step * 0.6);
          const travel = rocket.speed * (1 + rocket.boost * 9) * step * 36;
          rocket.x += HEADING.x * travel;
          rocket.y += HEADING.y * travel * (width / height);
          if (rocket.y < -0.05 || rocket.x > 1.05) {
            rocket.x = Math.random() * 0.9 - 0.1;
            rocket.y = 1.05;
            rocket.boost = 0;
          }
        }
        const x = rocket.x * width;
        const y = rocket.y * height;
        const qx = (x - width / 2) / calmWidth;
        const qy = (y - height / 2) / calmHeight;
        const calm = Math.min(1, Math.max(0, (qx * qx + qy * qy - 0.55) / 0.6));
        if (calm <= 0) {
          continue;
        }
        const scale = (rocket.size * (1 + rocket.boost * 0.4)) / ROCKET_HEIGHT;
        context.globalAlpha =
          (0.16 + rocket.depth * 0.42 + rocket.boost * 0.4) * calm;
        context.fillStyle =
          rocket.brand || rocket.boost > 0.3
            ? FOUNDATIONS.brand
            : FOUNDATIONS.inverse;
        context.setTransform(
          ratio * scale,
          0,
          0,
          ratio * scale,
          ratio * (x - scale * ROCKET_CENTRE.x),
          ratio * (y - scale * ROCKET_CENTRE.y),
        );
        context.fill(shape, "evenodd");
      }
      context.globalAlpha = 1;
      if (!still) {
        frame = window.requestAnimationFrame(draw);
      }
    };
    frame = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <canvas ref={canvasRef} className={styles["sky"]} aria-hidden="true" />
  );
}

export function ComingSoon() {
  return (
    <div className={styles["page"]}>
      <RocketSky />
      <section className={styles["center"]} aria-labelledby="coming-soon-title">
        <BuffaloMark size="lg" state="working" className={styles["mark"]} />
        <h1 id="coming-soon-title" className={styles["title"]}>
          Something fun is coming.
        </h1>
        <p className={styles["lede"]}>
          We&apos;re building the next Buffalo Projects.
        </p>
      </section>
      <p className={styles["footer"]}>Buffalo Projects</p>
    </div>
  );
}
