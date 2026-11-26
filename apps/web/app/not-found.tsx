import type { Metadata } from "next";
import Link from "next/link";

import styles from "./not-found.module.css";

import { PublicShellNav } from "@/components/public/PublicShellNav";
import { ButtonLink } from "@/components/ui/Button";
import { ArrowRight } from "@/icons";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { absolute: "Page not found | Buffalo Projects" },
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <>
      <PublicShellNav />
      <main id="main-content" className={cn(styles["page"], "bp-system")}>
        <div className={styles["content"]}>
          <svg
            className={styles["illustration"]}
            viewBox="0 0 480 280"
            aria-hidden="true"
            focusable="false"
          >
            <g className={styles["numbers"]}>
              <path d="M116 103 L65 173 L132 171 M117 106 L114 213" />
              <path d="M254 105 C211 83 181 114 180 157 C176 205 207 224 235 209 C260 194 267 127 254 105 Z" />
              <path d="M379 103 L328 173 L395 171 M380 106 L377 213" />
            </g>
            <path
              className={styles["trail"]}
              d="M212 163 C302 175 324 123 291 91 C262 64 228 93 256 116 C295 147 361 81 366 44"
            />
            <g className={styles["drift"]}>
              <svg
                x="331"
                y="0"
                width="72"
                height="78"
                viewBox="320 230 420 450"
              >
                <use href="/brand/buffalo-projects-rocket.svg#buffalo-projects-rocket" />
              </svg>
            </g>
          </svg>
          <p className={styles["eyebrow"]}>404 · Page not found</p>
          <h1>This one’s off the map.</h1>
          <p className={styles["description"]}>
            The page may have moved, or the link may be incorrect.
          </p>
          <ButtonLink render={<Link href="/" />} size="lg">
            Back to Explore <ArrowRight size={20} aria-hidden />
          </ButtonLink>
        </div>
      </main>
    </>
  );
}
