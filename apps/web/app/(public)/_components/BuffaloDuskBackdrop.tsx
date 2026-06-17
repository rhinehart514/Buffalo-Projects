"use client";

/**
 * BuffaloDuskBackdrop — the landing's hero background.
 *
 * It IS the reference painting (served from /public), drawn crisp and cover-fit
 * with a slow, near-imperceptible drift to keep it alive. The signature pixel
 * aesthetic lives in <PixelRevealOverlay/> (the load-time pixel dissolve), not
 * here — this layer stays a clean, faithful render of the painting.
 *
 * Pure canvas; the loop re-acquires the canvas each frame so it survives React
 * swapping the node. Reduced motion → a single static crisp frame.
 */

import { useEffect, useRef } from "react";

const IMG_SRC = "/landing/buffalo-dusk.png";

export function BuffaloDuskBackdrop({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const img = new window.Image();

    let raf = 0;
    let started = 0;
    let ready = false;

    function paint(now: number) {
      const cv = canvasRef.current;
      if (!cv) {
        return;
      }
      const W = cv.clientWidth;
      const H = cv.clientHeight;
      const bw = Math.max(1, Math.round(W * dpr));
      const bh = Math.max(1, Math.round(H * dpr));
      if (cv.width !== bw || cv.height !== bh) {
        cv.width = bw;
        cv.height = bh;
      }
      const ctx = cv.getContext("2d");
      if (!ctx) {
        return;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, bw, bh);
      if (!ready || !img.naturalWidth) {
        // eslint-disable-next-line no-restricted-syntax -- bespoke dusk navy (the painting's pre-load tone); no semantic token
        ctx.fillStyle = "#080b16";
        ctx.fillRect(0, 0, bw, bh);
        return;
      }
      const t = (now - started) / 1000;
      const kb = reduce ? 1.02 : 1.02 + 0.02 * (0.5 + 0.5 * Math.sin(t * 0.04));
      const scale =
        Math.max(bw / img.naturalWidth, bh / img.naturalHeight) * kb;
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, (bw - dw) / 2, (bh - dh) / 2, dw, dh);
    }

    function loop(now: number) {
      raf = window.requestAnimationFrame(loop);
      paint(now);
    }

    img.onload = () => {
      ready = true;
      started = performance.now();
      if (reduce) {
        paint(performance.now());
      }
    };
    img.src = IMG_SRC;

    started = performance.now();
    if (reduce) {
      paint(started);
    } else {
      raf = window.requestAnimationFrame(loop);
    }

    const onResize = () => {
      if (reduce) {
        paint(performance.now());
      }
    };
    window.addEventListener("resize", onResize);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-0 overflow-hidden bg-[#080b16] ${className ?? ""}`}
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {/* legibility scrims — left (hero copy), top (nav), bottom (strip). */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(100deg, rgba(4,6,16,0.82) 0%, rgba(4,6,16,0.46) 26%, rgba(4,6,16,0.08) 50%, transparent 70%)",
        }}
      />
      <div
        className="absolute inset-x-0 top-0 h-24"
        style={{
          backgroundImage:
            "linear-gradient(to bottom, rgba(4,6,16,0.62), transparent)",
        }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-40"
        style={{
          backgroundImage:
            "linear-gradient(to top, rgba(4,6,14,0.6), transparent)",
        }}
      />
    </div>
  );
}
