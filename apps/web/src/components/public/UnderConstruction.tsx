"use client";

import Link from "next/link";

import { hex, ShaderCanvas } from "./ShaderCanvas";

import styles from "@/components/public/UnderConstruction.module.css";
import { BUILD_SEASON_COLORS as C } from "@/tokens/buildSeason";
import { GENERATED_RAMPS } from "@/tokens/generated/colors";

const ACCENT = hex(C.logoBlue);
// The stage's `--bp-field-secondary`, so the drawing and its fallback match.
const PAPER = hex(GENERATED_RAMPS.foundation.fieldSecondary);

const COPY = {
  builder: {
    title: "Builder profiles are being rebuilt.",
    body: "Honestly, profiles weren’t good enough. We’re rebuilding them from the ground up. Your projects, work and links are safe, and they’ll come back better.",
    secondary: { href: "/events/this-week", label: "See this week in Buffalo" },
  },
} as const;

/**
 * What a builder page shows while public profiles are closed
 * (PUBLIC_PROFILES_OPEN off), in place of the profile. The animation is
 * decorative: a still frame under reduced motion, plain paper without WebGL.
 */
export function UnderConstruction({ kind }: { kind: "builder" }) {
  const copy = COPY[kind];
  return (
    <section className={styles["stage"]} aria-labelledby="under-construction">
      <div className={styles["canvas"]} aria-hidden="true">
        <ShaderCanvas
          load={async () =>
            (await import("./underConstructionShader")).CONSTRUCTION_SHADER
          }
          textures={{}}
          stillTime={60}
          uniforms={{
            u_layout: kind === "builder" ? 0 : 1,
            u_accent: ACCENT,
            u_paper: PAPER,
            u_loop: 9,
          }}
        />
      </div>
      <div className={styles["notice"]}>
        <p className={styles["kicker"]}>Under construction</p>
        <h1 id="under-construction" className={styles["title"]}>
          {copy.title}
        </h1>
        <p className={styles["body"]}>{copy.body}</p>
        <div className={styles["actions"]}>
          <Link className={styles["primary"]} href="/vision/profile">
            Tell me when it’s ready
          </Link>
          <Link className={styles["secondary"]} href={copy.secondary.href}>
            {copy.secondary.label}
          </Link>
        </div>
      </div>
    </section>
  );
}
