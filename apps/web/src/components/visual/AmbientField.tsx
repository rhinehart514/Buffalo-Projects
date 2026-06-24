"use client";

/**
 * AmbientField — the one sanctioned generative surface (DESIGN.md §Color).
 *
 * A calm, slowly-flowing field of brand blue over a near-black cool canvas,
 * sitting BEHIND header/hero text (absolute, pointer-events-none, aria-hidden).
 * It is ambient brand texture — content legibility always wins, so opacity is
 * low, motion is subtle, and the field is masked to fade out at the edges so it
 * never competes with copy. It is the gradient-blocklist's single exception,
 * parallel to the glass-on-floating-chrome carve-out.
 *
 * Honesty: the field's energy scales with the real `intensity` passed in by the
 * integrator. Behind the hub header that is the builder's recent cadence;
 * behind the public hero it is a low, fixed ambient value (calm brand texture,
 * not a claim to react to data it doesn't have).
 *
 * Fallbacks: when `prefers-reduced-motion` is set, or WebGL is unavailable, we
 * render a calm STATIC CSS gradient in the same palette instead of the animated
 * shader. The shader never hard-crashes the surface if WebGL is missing.
 *
 * Lives in shared space (not a route group) because more than one surface uses
 * it. Do not add a second generative surface.
 */

import type { MeshGradientProps } from "@paper-design/shaders-react";
import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

import { presenceFlash } from "@/lib/animations";
import { COLOR_PRIMITIVES } from "@/tokens/primitives/colors";

// MeshGradient is a client-only WebGL component. Lazy-load it with ssr:false so
// it stays out of the server bundle and never runs during SSR.
const MeshGradient = dynamic<MeshGradientProps>(
  () => import("@paper-design/shaders-react").then((m) => m.MeshGradient),
  { ssr: false },
);

interface AmbientFieldProps {
  /** 0..1, derived from recent velocity (more shipping = more). */
  intensity: number;
  className?: string;
  /**
   * HONEST presence flash. Bump this with a value that CHANGES the instant a
   * REAL write lands (e.g. the new entry id, or a write counter). Each distinct
   * value fires ONE blue settle across the field — never a pulse, never a loop.
   * Leave undefined for an ambient-only field. Suppressed under reduced motion.
   */
  flashKey?: string | number | null;
}

// ─── Palette ─────────────────────────────────────────────────────────────
// Brand blue (#2F73F0) spots over a near-black cool canvas (≈ #111314).
// Two blue tones + the canvas keep the field reading as one cool field, not a
// rainbow. The blues are the brand accent from tokens; the canvas is a bespoke
// near-black with a faint cool cast (no exact token) the WebGL context needs as
// a literal.
// eslint-disable-next-line no-restricted-syntax -- bespoke shader canvas tone, no exact token
const CANVAS = "#111314";
const BLUE_STRONG = COLOR_PRIMITIVES.blue[500];
const BLUE_DEEP = COLOR_PRIMITIVES.blue[700];

// Soft radial fade so the field dissolves at the edges and never frames the
// header text. Reused as both mask and (for the fallback) a vignette.
const EDGE_FADE_MASK =
  "radial-gradient(120% 100% at 50% 0%, #000 30%, transparent 95%)";

// ─── WebGL capability probe ──────────────────────────────────────────────
// Cheap one-shot check: can the browser give us a WebGL context at all? If not
// (old device, blocklisted GPU, headless), we fall back to the static gradient
// rather than letting the shader fail to mount.
function detectWebGL(): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2") ||
      canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl");
    return Boolean(gl);
  } catch {
    return false;
  }
}

// ─── Static fallback ─────────────────────────────────────────────────────
// Same palette, no animation. Two off-center blue glows over the cool canvas,
// faded at the edges. Used for reduced-motion and no-WebGL. Intensity still
// nudges the glow opacity so the visual reads honestly (calmer when idle), but
// nothing moves.
function StaticField({ glow }: { glow: number }) {
  return (
    <div
      aria-hidden
      className="absolute inset-0"
      style={{
        backgroundColor: CANVAS,
        backgroundImage: [
          `radial-gradient(60% 80% at 22% 8%, ${BLUE_STRONG}${alphaHex(
            0.1 + glow * 0.14,
          )} 0%, transparent 60%)`,
          `radial-gradient(50% 70% at 82% 0%, ${BLUE_DEEP}${alphaHex(
            0.12 + glow * 0.12,
          )} 0%, transparent 65%)`,
        ].join(", "),
        maskImage: EDGE_FADE_MASK,
        WebkitMaskImage: EDGE_FADE_MASK,
      }}
    />
  );
}

// 0..1 → two-digit hex alpha suffix for an 8-digit hex color.
function alphaHex(a: number): string {
  const clamped = Math.max(0, Math.min(1, a));
  return Math.round(clamped * 255)
    .toString(16)
    .padStart(2, "0");
}

export function AmbientField({
  intensity,
  className,
  flashKey,
}: AmbientFieldProps) {
  const i = Math.max(
    0,
    Math.min(1, Number.isFinite(intensity) ? intensity : 0),
  );
  const reduceMotion = useReducedMotion() ?? false;

  // Resolve WebGL support on the client only (after mount). Start as `null`
  // (unknown) so the first paint is the safe static fallback, then upgrade to
  // the shader once we confirm WebGL is available.
  const [webglReady, setWebglReady] = useState<boolean | null>(null);
  useEffect(() => {
    setWebglReady(detectWebGL());
  }, []);

  const useShader = !reduceMotion && webglReady === true;

  // ── intensity → shader params ──
  // Everything scales off real activity. At i=0 the field is nearly frozen and
  // sparse; at i=1 it flows and densifies — but all within a deliberately
  // subtle band so it stays ambient texture behind text.
  //   speed:      0.06 → 0.34  (slow drift even at full tilt)
  //   distortion: 0.45 → 0.85  (organic flow / density)
  //   swirl:      0.10 → 0.42  (vortex motion)
  //   scale:      1.6  → 1.15  (busier = tighter, more spots in frame)
  //   opacity:    0.10 → 0.26  (legibility wins; never bright)
  const speed = 0.06 + i * 0.28;
  const distortion = 0.45 + i * 0.4;
  const swirl = 0.1 + i * 0.32;
  const scale = 1.6 - i * 0.45;
  const fieldOpacity = 0.1 + i * 0.16;

  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-0 overflow-hidden ${
        className ?? ""
      }`}
    >
      {useShader ? (
        <div
          className="absolute inset-0"
          style={{
            opacity: fieldOpacity,
            maskImage: EDGE_FADE_MASK,
            WebkitMaskImage: EDGE_FADE_MASK,
          }}
        >
          <MeshGradient
            className="h-full w-full"
            colors={[CANVAS, BLUE_DEEP, BLUE_STRONG, CANVAS]}
            distortion={distortion}
            swirl={swirl}
            grainOverlay={0.04}
            speed={speed}
            scale={scale}
          />
        </div>
      ) : (
        <StaticField glow={i} />
      )}

      {/* Honest presence flash: one blue settle when a REAL write lands. Rides
          on top of the field, masked to the same edges, and fades to nothing.
          Suppressed under reduced motion (presenceFlash.resolve). One shot per
          distinct flashKey — never a pulse, never a loop. */}
      <AnimatePresence mode="wait">
        {flashKey != null && (
          <m.div
            key={flashKey}
            aria-hidden
            variants={presenceFlash.resolve(reduceMotion)}
            initial="initial"
            animate="flash"
            className="absolute inset-0"
            style={{
              backgroundImage: `radial-gradient(70% 90% at 50% 0%, ${BLUE_STRONG}40 0%, transparent 70%)`,
              maskImage: EDGE_FADE_MASK,
              WebkitMaskImage: EDGE_FADE_MASK,
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
