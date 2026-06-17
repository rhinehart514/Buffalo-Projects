"use client";

/**
 * PixelRevealOverlay — the landing's signature load transition.
 *
 * On first paint the whole viewport is covered in solid pixel blocks that clear
 * in a shuffled order, dissolving away to uncover the page (nav + hero) in a
 * pixelated-to-sharp reveal. One-shot: unmounts when finished, so it never
 * blocks interaction. Under prefers-reduced-motion it never renders.
 *
 * Portaled to <body> so it escapes the `main` stacking context and truly covers
 * everything (including the fixed nav). Pure canvas — the pixel aesthetic the
 * landing is built around, expressed as a transition, not a permanent degrade.
 */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const REVEAL_MS = 1500;
const BLOCK = 18; // css px per pixel-block
// eslint-disable-next-line no-restricted-syntax -- bespoke dusk navy matching the painting; no semantic token
const FILL = "#080b16";

function shuffle(n: number, seed: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  let s = seed >>> 0;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

const easeInOut = (x: number) =>
  x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

export function PixelRevealOverlay() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [done, setDone] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) {
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDone(true);
      return;
    }
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) {
      setDone(true);
      return;
    }
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let raf = 0;
    let start = 0;
    let order: number[] | null = null;

    function frame(now: number) {
      if (!start) {
        start = now;
      }
      const bw = Math.max(1, Math.round(window.innerWidth * dpr));
      const bh = Math.max(1, Math.round(window.innerHeight * dpr));
      if (cv!.width !== bw || cv!.height !== bh) {
        cv!.width = bw;
        cv!.height = bh;
        order = null;
      }
      ctx!.setTransform(1, 0, 0, 1, 0, 0);
      ctx!.clearRect(0, 0, bw, bh);
      const p = Math.min(1, (now - start) / REVEAL_MS);
      if (p >= 1) {
        setDone(true);
        return;
      }
      const bpx = Math.max(1, Math.round(BLOCK * dpr));
      const cols = Math.ceil(bw / bpx);
      const rows = Math.ceil(bh / bpx);
      const total = cols * rows;
      if (!order || order.length !== total) {
        order = shuffle(total, 1337);
      }
      const covered = Math.floor((1 - easeInOut(p)) * total);
      ctx!.fillStyle = FILL;
      for (let i = 0; i < covered; i++) {
        const b = order[i]!;
        ctx!.fillRect((b % cols) * bpx, Math.floor(b / cols) * bpx, bpx, bpx);
      }
      raf = window.requestAnimationFrame(frame);
    }
    raf = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(raf);
  }, [mounted]);

  if (done || !mounted || typeof document === "undefined") {
    return null;
  }
  return createPortal(
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[9999] h-full w-full"
    />,
    document.body,
  );
}
