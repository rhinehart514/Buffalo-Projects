"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import {
  ShaderCanvas,
  hex,
  type Uniforms,
} from "@/components/public/ShaderCanvas";

/**
 * The radar ground behind a quiet part of a profile screen: the lake-effect
 * band as range gates, the beam turning slowly, the wind leaning a little
 * toward the pointer. Its colours are the screen's own tokens, read where it
 * is mounted, so it follows light and dark. Decorative, and still when motion
 * is reduced. Never put it behind rows or controls.
 */

const TOKENS = {
  u_bg: "--fi-field",
  u_tr: "--fi-radar-trace",
  u_cell: "--fi-radar-cell",
  u_acc: "--fi-blue",
} as const;

/** The wind's rest bearing, and how far the pointer may lean it. */
const WIND = -0.3;
const LEAN = 0.22;

type Palette = Record<keyof typeof TOKENS, Float32Array>;

function readPalette(from: Element): Palette | null {
  const styles = window.getComputedStyle(from);
  const read = (token: string) => {
    const value = styles.getPropertyValue(token).trim();
    return /^#[0-9a-f]{6}$/i.test(value) ? hex(value) : null;
  };
  const bg = read(TOKENS.u_bg);
  const tr = read(TOKENS.u_tr);
  const cell = read(TOKENS.u_cell);
  const acc = read(TOKENS.u_acc);
  return bg && tr && cell && acc
    ? { u_bg: bg, u_tr: tr, u_cell: cell, u_acc: acc }
    : null;
}

export function RadarGround() {
  const holder = useRef<HTMLSpanElement>(null);
  const [palette, setPalette] = useState<Palette | null>(null);
  // Where the wind is leaning, eased toward the pointer once a frame.
  const wind = useRef({ now: WIND, to: WIND });

  useEffect(() => {
    const at = holder.current;
    if (!at) {
      return undefined;
    }
    const read = () => setPalette(readPalette(at));
    read();
    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    scheme.addEventListener("change", read);
    function onPointer(event: PointerEvent) {
      const across = event.clientX / Math.max(window.innerWidth, 1);
      wind.current.to = WIND + (across - 0.5) * 2 * LEAN;
    }
    window.addEventListener("pointermove", onPointer, { passive: true });
    return () => {
      scheme.removeEventListener("change", read);
      window.removeEventListener("pointermove", onPointer);
    };
  }, []);

  const uniforms = useMemo<Uniforms | null>(
    () =>
      palette
        ? {
            ...palette,
            u_sx: 0.78,
            u_sy: 0.3,
            u_gate: 5,
            u_deg: 1.5,
            u_sweep: 1,
            u_ang: WIND,
            u_w: 0.2,
            u_air: 0.5,
          }
        : null,
    [palette],
  );

  return (
    <span ref={holder} aria-hidden style={{ position: "absolute", inset: 0 }}>
      {uniforms ? (
        <ShaderCanvas
          // A new palette is a new canvas: its colours are set once.
          key={uniforms["u_bg"]?.toString()}
          load={async () => (await import("./gatesShader")).GATES_SHADER}
          textures={{}}
          uniforms={uniforms}
          stillTime={6}
          maxDpr={2}
          onFrame={() => {
            const lean = wind.current;
            lean.now += (lean.to - lean.now) * 0.04;
            uniforms["u_ang"] = lean.now;
          }}
        />
      ) : null}
    </span>
  );
}
