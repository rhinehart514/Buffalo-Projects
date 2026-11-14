import type { Metadata } from "next";
import Link from "next/link";

import { publicPageMetadata } from "@/lib/publicPages";
import styles from "@/projectImport/ui/ProjectGrid.module.css";

export const metadata: Metadata = publicPageMetadata({
  title: "Your projects, read from GitHub and checked every night",
  description:
    "Sign in, connect GitHub, and every project you build shows up with its live site, its deploys and what your agents found.",
  path: "/grid",
});

const STEPS = [
  ["Sign in", "With Google, GitHub or email."],
  [
    "Connect GitHub",
    "Read-only use: repos, deploys and commits. Nothing you add is public.",
  ],
  [
    "See what needs you",
    "Failed deploys and dead links first, then every project on one grid.",
  ],
  [
    "Hand work to your agent",
    "Claude Code on your machine, or OpenClaw, Claudia and others. They report back to the grid.",
  ],
] as const;

export default function GridFrontDoor() {
  return (
    <div className={`${styles["page"]} ${styles["publicPage"]}`}>
      <section className={styles["door"]}>
        <h1 className={styles["display"]}>
          Everything you&apos;ve built, read from GitHub and checked every
          night.
        </h1>
        <p className={styles["lede"]}>
          Live sites, failed deploys, what shipped this week and how much your
          agents wrote, on one grid.
        </p>
        <Link
          className={styles["primary"]}
          href={`/signin?redirect=${encodeURIComponent("/app/import")}`}
        >
          <span>Get your grid</span>
          <small>Free. Takes about a minute.</small>
        </Link>
        <ol className={styles["sources"]}>
          {STEPS.map(([name, detail]) => (
            <li key={name} className={styles["source"]}>
              <span>
                <strong>{name}</strong>
                <em>{detail}</em>
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
