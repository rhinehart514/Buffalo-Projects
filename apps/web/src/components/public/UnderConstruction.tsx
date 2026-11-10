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
  organization: {
    title: "Organization pages are being rebuilt.",
    body: "Jobs, events and updates keep flowing while we work. We’re rebuilding how they come together, so each page shows who’s hiring, what’s new and how to get involved.",
    secondary: { href: "/jobs", label: "Browse open jobs" },
  },
} as const;

/**
 * A notice at the top of builder and organization pages while they are
 * rebuilt. The page's own content stays below it. The animation is
 * decorative: a still frame under reduced motion, plain paper without WebGL.
 */
export function UnderConstruction({
  kind,
}: {
  kind: "builder" | "organization";
}) {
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
        <p id="under-construction" className={styles["title"]}>
          {copy.title}
        </p>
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
