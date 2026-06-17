"use client";

/**
 * PixelReveal — the page-wide pixel transition language.
 *
 * Wraps any block of content. While off-screen the content is covered by solid
 * pixel blocks; when it scrolls into view the blocks dissolve away in a shuffled
 * order, materializing the content in the same pixelated-to-sharp aesthetic as
 * the landing's load reveal. One-shot per element (unmounts the overlay when
 * finished). Under prefers-reduced-motion it renders content immediately.
 *
 * Pure canvas overlay (no layout impact); pairs with <PixelRevealOverlay/> (the
 * full-screen load reveal) so the whole site shares one pixel transition idiom.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";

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

interface PixelRevealProps {
  children: ReactNode;
  className?: string;
  /** block color — should match the surface the content sits on (dark by default) */
  fill?: string;
  /** dissolve duration (ms) */
  durationMs?: number;
  /** css px per pixel-block */
  block?: number;
  /** seed so adjacent reveals dissolve differently */
  seed?: number;
}

export function PixelReveal({
  children,
  className,
  // eslint-disable-next-line no-restricted-syntax -- bespoke dusk navy matching the painting; no semantic token
  fill = "#080b16",
  durationMs = 850,
  block = 16,
  seed = 1337,
}: PixelRevealProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDone(true);
      return;
    }
    const cv = canvasRef.current;
    const el = wrapRef.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !el || !ctx) {
      setDone(true);
      return;
    }
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let raf = 0;
    let start = 0;
    let triggered = false;
    let order: number[] | null = null;

    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !triggered) {
          triggered = true;
          start = performance.now();
        }
      },
      { threshold: 0.18 },
    );
    io.observe(el);

    function frame(now: number) {
      raf = window.requestAnimationFrame(frame);
      const W = el!.clientWidth;
      const H = el!.clientHeight;
      const bw = Math.max(1, Math.round(W * dpr));
      const bh = Math.max(1, Math.round(H * dpr));
      if (cv!.width !== bw || cv!.height !== bh) {
        cv!.width = bw;
        cv!.height = bh;
        order = null;
      }
      ctx!.setTransform(1, 0, 0, 1, 0, 0);
      ctx!.clearRect(0, 0, bw, bh);
      const bpx = Math.max(1, Math.round(block * dpr));
      const cols = Math.ceil(bw / bpx);
      const rows = Math.ceil(bh / bpx);
      const total = cols * rows;
      if (!order || order.length !== total) {
        order = shuffle(total, seed);
      }
      const p = triggered ? Math.min(1, (now - start) / durationMs) : 0;
      if (triggered && p >= 1) {
        setDone(true);
        window.cancelAnimationFrame(raf);
        io.disconnect();
        return;
      }
      const covered = triggered
        ? Math.floor((1 - easeInOut(p)) * total)
        : total;
      ctx!.fillStyle = fill;
      for (let i = 0; i < covered; i++) {
        const b = order[i]!;
        ctx!.fillRect((b % cols) * bpx, Math.floor(b / cols) * bpx, bpx, bpx);
      }
    }
    raf = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [fill, durationMs, block, seed]);

  return (
    <div ref={wrapRef} className={`relative ${className ?? ""}`}>
      {children}
      {!done && (
        <canvas
          ref={canvasRef}
          aria-hidden
          className="pointer-events-none absolute inset-0 z-20 h-full w-full"
        />
      )}
    </div>
  );
}
