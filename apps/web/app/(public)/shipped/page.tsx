import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";

import o13 from "../cohorts/october-13/October13.module.css";

import { BuildAreaJump, BuildSections, loadSection } from "./BuildSections";
import { ShipLog } from "./ShipLog";
import styles from "./Shipped.module.css";

import {
  readBuildAreaParams,
  type BuildAreaSearchParams,
} from "@/building/buildAreaParams";
import { listPublicExhibits } from "@/exhibits/service";
import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";
import { listPublicAsks } from "@/projectAsks/service";
import { listShips } from "@/shipped/repository";
import { shipWeek, type Ship } from "@/shipped/shipLog";
import { logger } from "@/utils/logger";
import { listPublicOutputs } from "@/weeklyProduction/service";

const SITE_URL = "https://buffaloprojects.com";
const TITLE =
  "Shipped: one thing a week, and feedback on it | Buffalo Projects";
const DESCRIPTION =
  "Ship one thing a week and get feedback on it. See what Buffalo is building and what it needs help with, and show yours on Tuesday nights at 469 Franklin.";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: {
    canonical: `${SITE_URL}/shipped`,
    types: { "application/feed+json": "/feeds/asks.json" },
  },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE_URL}/shipped`,
    siteName: "Buffalo Projects",
    images: [{ url: `${SITE_URL}/og-image.png`, width: 1200, height: 630 }],
    type: "website",
    locale: "en_US",
  },
};

const WORD = "SHIPPED";

async function readShips(): Promise<Ship[]> {
  try {
    return await listShips();
  } catch (error) {
    logger.error("Failed to read the ship log for the page", error);
    return [];
  }
}

export default async function ShippedPage({
  searchParams,
}: {
  searchParams: Promise<BuildAreaSearchParams>;
}) {
  const { askQuery, askCursor, exhibitCursor, outputCursor } =
    readBuildAreaParams(await searchParams);

  const [ships, asks, exhibits, outputs] = await Promise.all([
    readShips(),
    loadSection("asks", () => listPublicAsks(askCursor, askQuery)),
    loadSection("exhibits", () => listPublicExhibits(exhibitCursor)),
    loadSection("outputs", () => listPublicOutputs(outputCursor)),
  ]);
  const build = { asks, askQuery, exhibits, outputs };

  return (
    <article className={`${o13["page"]} ${styles["shipped"]}`}>
      <header className={styles["hero"]}>
        <div className={o13["frame"]}>
          <p className={o13["label"]}>
            Every week · {WEEKLY_COHORT_NIGHT.day}s at{" "}
            {WEEKLY_COHORT_NIGHT.place}
          </p>
          <h1 className={`${o13["board"]} ${styles["word"]}`}>
            <span className="sr-only">Shipped</span>
            <span className={o13["flaps"]} aria-hidden="true">
              {[...WORD].map((char, index) => (
                <span
                  key={`${char}-${index}`}
                  className={o13["flap"]}
                  style={{ "--flap": index } as CSSProperties}
                >
                  <span className={o13["char"]}>{char}</span>
                </span>
              ))}
            </span>
          </h1>
          <div className={styles["standard"]}>
            <p className={styles["rule"]}>
              Someone shipped something.
              <br />
              Tell them what you think.
            </p>
            <p className={styles["lead"]}>
              Every week, people here ship one thing. Feedback is how it gets
              better. Pick one, try it, and say one honest thing.
            </p>
          </div>
        </div>
      </header>

      <BuildAreaJump data={build} />

      <ShipLog initialShips={ships} currentWeek={shipWeek()} />

      <BuildSections data={build} />

      <footer className={styles["foot"]}>
        <div className={`${o13["frame"]} ${styles["footRow"]}`}>
          <p className={styles["muted"]}>
            {WEEKLY_COHORT_NIGHT.day}s, {WEEKLY_COHORT_NIGHT.hours},{" "}
            {WEEKLY_COHORT_NIGHT.address}. Free.
          </p>
          <Link className={o13["textLink"]} href={WEEKLY_COHORT_NIGHT.path}>
            About Tuesday nights <span aria-hidden="true">→</span>
          </Link>
        </div>
      </footer>
    </article>
  );
}
