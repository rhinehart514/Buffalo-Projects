"use client";

import styles from "./BuildSeason.module.css";

import { ShaderCanvas, hex } from "@/components/public/ShaderCanvas";
import { cn } from "@/lib/utils";
import { BUILD_SEASON_COLORS as C } from "@/tokens/buildSeason";

/* The four moving backgrounds, ported from the Build Season canvas. Every
   uniform is passed here because WebGL starts them all at zero. */

const NIGHT = hex(C.night);
const PAPER = hex(C.paper);
const INK = hex(C.ink);
const BLUE = hex(C.logoBlue);

const ATLAS = { src: "/build-season/card-atlas.png", mipmap: true };
const MASK = { src: "/build-season/rocket-mask.png" };
const MASK_MIPPED = { src: "/build-season/rocket-mask.png", mipmap: true };

/** The film loops every 20.5 s; FilmHero times the HTML end card to it. */
export const FILM_LOOP_SECONDS = 20.5;

/** Film time when the end card has faded: the first play is done. */
export const FILM_DONE_SECONDS = 16.3;

/**
 * The first play gets to the point sooner. The still pile (0 to 3 s) passes
 * in one second, the flips (3 to 7.5 s) run at 1.5x, then the film keeps
 * real time. The end card arrives at 9 s instead of 12.5 s.
 */
function introClock(seconds: number) {
  if (seconds < 1) {
    return 0.5 + seconds * 2.5;
  }
  if (seconds < 4) {
    return 3 + (seconds - 1) * 1.5;
  }
  return seconds + 3.5;
}

/** The film: the pile, the flip, the burn, the launch. The end card is HTML. */
export function FilmBackground({
  onFrame,
  holdAt,
}: {
  onFrame?: (seconds: number, width: number, height: number) => void;
  holdAt?: number | null;
}) {
  return (
    <ShaderCanvas
      onFrame={onFrame}
      holdAt={holdAt}
      clock={introClock}
      load={async () => (await import("./shaders")).FILM_SHADER}
      textures={{
        u_mask: MASK,
        u_atlas: { ...ATLAS, hiDpiSrc: "/build-season/card-atlas@2x.png" },
      }}
      uniforms={{
        u_gap: 7,
        u_speed: 1,
        u_freeze: -1,
        u_logoX: 0.5,
        u_bg: NIGHT,
        u_paper: PAPER,
        u_ink: INK,
        u_accent: BLUE,
        u_mark: BLUE,
        u_markInk: PAPER,
        u_endCard: 0,
      }}
      respond={(width, height) => {
        const portrait = height > width;
        return portrait
          ? {
              u_cell: Math.min(110, Math.max(44, width / 8)),
              u_logoSize: 0.84,
              u_logoY: 0.56,
            }
          : {
              u_cell: Math.min(120, Math.max(72, width / 15)),
              u_logoSize: 0.74,
              // Keep the rocket clear of the site nav and the waitlist bar.
              u_logoY: 0.5 + 40 / height,
            };
      }}
      // Under reduced motion, hold on the finished rocket.
      stillTime={8}
    />
  );
}

/** Applications falling in three depths behind the 109. */
export function PileBackground() {
  return (
    <ShaderCanvas
      load={async () => (await import("./shaders")).PILE_SHADER}
      className={styles["seamless"]}
      textures={{ u_atlas: ATLAS }}
      uniforms={{
        u_cell: 120,
        u_strength: 0.55,
        u_speed: 1,
        u_bg: NIGHT,
        u_paper: PAPER,
        u_ink: INK,
        u_accent: BLUE,
      }}
    />
  );
}

/** Faint rockets; now and then one launches and its flyers burn behind it. */
export function FieldBackground() {
  return (
    <ShaderCanvas
      load={async () => (await import("./shaders")).FIELD_SHADER}
      className={cn(styles["seamless"], styles["bleedDown"])}
      textures={{ u_mask: MASK_MIPPED, u_atlas: ATLAS }}
      uniforms={{
        u_cell: 72,
        u_size: 0.36,
        u_rate: 0.14,
        u_speed: 1,
        u_offset: 0,
        u_bg: NIGHT,
        u_idle: hex(C.idleRocket),
        u_accent: BLUE,
        u_paper: PAPER,
        u_ink: INK,
      }}
    />
  );
}

/** A launch every two seconds, each shedding a wake of burning flyers. */
export function TrailsBackground() {
  return (
    <ShaderCanvas
      load={async () => (await import("./shaders")).TRAILS_SHADER}
      className={cn(styles["seamless"], styles["bleedUp"])}
      textures={{ u_mask: MASK_MIPPED, u_atlas: ATLAS }}
      uniforms={{
        u_size: 30,
        u_speed: 1,
        u_offset: 0,
        u_trail: 0.1,
        u_bg: NIGHT,
        u_accent: BLUE,
        u_trailCol: hex(C.trailBlue),
        u_paper: PAPER,
        u_ink: INK,
      }}
    />
  );
}
